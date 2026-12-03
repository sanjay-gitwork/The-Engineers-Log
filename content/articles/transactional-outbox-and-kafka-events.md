---
title: "Transactional Outbox and Reliable Kafka Events"
description: "Eliminate dual-write bugs between PostgreSQL and Kafka using the transactional outbox pattern, Debezium CDC polling, and idempotent consumer handlers."
date: "2026-08-25"
author: "Sanjay"
category: "Engineering"
subcategory: "Messaging"
tags:
  - Kafka
  - Distributed Systems
  - PostgreSQL
  - Event-Driven
cover: "/images/transactional-outbox-and-kafka-events.webp"
coverAlt: "Flow diagram illustrating atomic PostgreSQL outbox writes streamed via Debezium CDC into Apache Kafka"
published: true
featured: false
readingTime: auto
faq:
  - question: "Why not just publish to Kafka right after the SQL commit?"
    answer: "If the process crashes, restarts, or encounters a network timeout between committing the SQL transaction and receiving a Kafka broker ack, the database changes persist while the event is permanently lost."
  - question: "Does the transactional outbox pattern provide exactly-once delivery?"
    answer: "It guarantees at-least-once delivery from database to broker. Consumers must still be idempotent using a deduplication table or natural unique constraints to achieve effectively-once processing."
---

Writing to a relational database and publishing a domain event to Kafka in the same request handler looks deceptively simple—until production traffic exposes the dual-write gap.

If you publish to Kafka *before* committing PostgreSQL, a rolled-back transaction leaks phantom events to downstream billing or notification services. If you publish *after* committing, a broker timeout or pod eviction leaves the database mutated with no event ever emitted. Two-phase commit (`XA`) introduces coordinator bottlenecks and poor availability; the **Transactional Outbox** pattern solves the problem using single-database ACID guarantees.

## Atomic State + Event Persistence

Instead of calling the Kafka producer inside your business transaction, insert an immutable event row into an `outbox_events` table within the **exact same database transaction** as the domain mutation.

```sql title="migrations/20260825_create_outbox_events.sql" {2-10,13-15}
CREATE TABLE outbox_events (
  id             UUID PRIMARY KEY,
  aggregate_type TEXT NOT NULL,
  aggregate_id   TEXT NOT NULL,
  event_type     TEXT NOT NULL,
  payload        JSONB NOT NULL,
  trace_context  JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at   TIMESTAMPTZ
);

-- Partial index keeps polling queries O(unpublished) regardless of table history
CREATE INDEX idx_outbox_unpublished
  ON outbox_events (created_at ASC)
  WHERE published_at IS NULL;
```

Notice how [zero-downtime PostgreSQL schema practices](/articles/postgres-zero-downtime-schema-migrations) apply here too: keeping `outbox_events` append-only and partitioned by day (or pruned on a schedule) prevents vacuum bloat from slowing down high-throughput transactions.

## Relay Strategies: Polling vs. Log Tailing (CDC)

Once events land atomically in `outbox_events`, a separate relay process forwards them to Kafka. Choosing between SQL polling and Change Data Capture (CDC) via Debezium depends on your latency and operational budget.

| Dimension | Polling Relay (`SKIP LOCKED`) | Log-Tailing CDC (Debezium + Kafka Connect) |
| :--- | :--- | :--- |
| End-to-end latency | 100ms–1,000ms (interval bound) | 10ms–50ms (WAL stream) |
| Database read load | Periodic index scans on primary | Zero query load (reads WAL replication slot) |
| Operational footprint | Lightweight worker inside existing fleet | Requires Kafka Connect + slot monitoring |
| Ordering guarantee | Requires `PARTITION BY` or single-worker lock | Strict per-LSN transaction commit order |

### Implementing a Polling Relay Safely

If you start with a polling relay before adopting Debezium, use `FOR UPDATE SKIP LOCKED` so multiple relay replicas never contend on the same batch:

```ts title="src/messaging/outbox-relay.ts" {4-10,16-22}
export async function relayBatch(db: Pool, producer: KafkaProducer): Promise<number> {
  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query<OutboxRow>(
      `SELECT id, aggregate_type, aggregate_id, event_type, payload
       FROM outbox_events
       WHERE published_at IS NULL
       ORDER BY created_at ASC
       LIMIT 100
       FOR UPDATE SKIP LOCKED`,
    );
    if (rows.length === 0) return 0;

    await producer.sendBatch(
      rows.map((row) => ({
        topic: `domain.${row.aggregate_type.toLowerCase()}`,
        key: row.aggregate_id,
        value: JSON.stringify(row.payload),
        headers: { 'event-id': row.id, 'event-type': row.event_type },
      })),
    );

    await tx.query(
      `UPDATE outbox_events SET published_at = NOW() WHERE id = ANY($1::uuid[])`,
      [rows.map((r) => r.id)],
    );
    return rows.length;
  });
}
```

> [!WARNING]
> If the relay crashes *after* `producer.sendBatch` succeeds but *before* `UPDATE outbox_events` commits, the batch will be republished on the next cycle. Outbox relays always deliver **at least once**.

## Designing Idempotent Kafka Consumers

Because at-least-once delivery means duplicates are inevitable during rebalances or relay crashes, every consumer must deduplicate using the `event-id` header—mirroring how [idempotency keys protect HTTP mutations](/articles/api-design-principles).

- Store processed `event_id` values in a `processed_events` table inside the consumer's local transaction.
- Handle `23505` (`unique_violation`) as a clean no-op and commit the Kafka offset.
- Partition Kafka topics by `aggregate_id` so state transitions for a single entity remain strictly ordered.
- Route poison-pill deserialization errors to a dead-letter topic (DLT) rather than stalling the entire partition.

```ts title="src/messaging/invoice-consumer.ts" {3-10}
async function handleEvent(db: Pool, eventId: string, payload: InvoicePaidEvent) {
  await db.withTransaction(async (tx) => {
    const inserted = await tx.query(
      `INSERT INTO processed_events (event_id, processed_at)
       VALUES ($1, NOW())
       ON CONFLICT (event_id) DO NOTHING`,
      [eventId],
    );
    if (inserted.rowCount === 0) {
      return; // Duplicate delivery safely ignored
    }

    await tx.query(
      `UPDATE subscriptions SET status = 'active' WHERE id = $1`,
      [payload.subscriptionId],
    );
  });
}
```

> [!TIP]
> When running Debezium CDC on PostgreSQL, monitor `pg_replication_slots` continuously. An inactive Kafka Connect worker retains WAL segments indefinitely, which can fill primary disk storage within hours under heavy write load.

## Trade-offs and Cleanup Discipline

The transactional outbox adds an extra table write per transaction and shifts event schema validation earlier into your service boundary. Yet for financial ledgers, user provisioning, and order pipelines, trading a sub-millisecond local insert for guaranteed consistency eliminates an entire class of silent data divergence bugs. Pair the outbox with daily partition drops (`DROP TABLE outbox_events_2026_08_01`) rather than bulk `DELETE` statements so table size stays flat forever.
