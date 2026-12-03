---
title: "Kafka Partitioning, Watermarks, and Debezium CDC"
description: "Build low-latency streaming pipelines with deterministic Kafka partitioning, bounded out-of-order watermarks, and transactional outbox CDC."
date: "2026-07-07"
author: "Sanjay"
category: "Data"
subcategory: "Streaming"
tags:
  - Kafka
  - CDC
  - Debezium
  - Streaming
cover: "/images/kafka-partitioning-watermarks-and-cdc.webp"
coverAlt: "Kafka partition topology, Debezium WAL capture, and Flink event-time watermark timeline"
published: true
featured: false
readingTime: auto
---

Event-driven architectures fail silently when out-of-order network retries scramble state transitions or dual-writes leave the database committed while Kafka drops the event. Reliable streaming starts with three primitives: **deterministic partition keys**, **transactional Change Data Capture (CDC)**, and **event-time watermarks**.

## Partition Keys, Ordering, and Consumer Skew

Kafka guarantees strict ordering **only within a single partition**, never across an entire topic. Choosing the wrong partition key creates either silent race conditions or catastrophic hot-partition bottlenecks:

- **Entity-scoped keys (`account_id` or `order_id`):** Guarantees that `OrderCreated`, `PaymentCaptured`, and `OrderRefunded` land on the same partition in exact causal order.
- **High-cardinality skew guard:** Partitioning by `tenant_id` works well until one enterprise tenant generates 70% of traffic, pinning 11 of 12 consumer instances idle. For skewed tenants, suffix hot keys with a bounded shard (`tenant_id#0..3`) when strict cross-subkey ordering is unnecessary.

```json {3-8,12-16} title="connect/debezium-orders-outbox.json"
{
  "name": "orders-outbox-connector",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "plugin.name": "pgoutput",
    "slot.name": "debezium_orders_slot",
    "table.include.list": "public.outbox_events",
    "tombstones.on.delete": "false",
    "transforms": "outbox",
    "transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter",
    "transforms.outbox.table.field.event.key": "aggregate_id",
    "transforms.outbox.table.field.event.payload": "payload",
    "transforms.outbox.route.by.field": "aggregate_type",
    "transforms.outbox.route.topic.replacement": "domain.${routedByValue}.events.v1"
  }
}
```

## Eliminating Dual-Writes with the Transactional Outbox

Calling `db.commit()` and then `kafkaProducer.send()` in application code is a classic distributed bug: if the pod crashes between those two lines, the database changes without ever emitting an event. The **Transactional Outbox** pattern writes domain state and an `outbox_events` row in the **same local ACID transaction**, letting Debezium tail PostgreSQL's Write-Ahead Log (`pgoutput`) asynchronously.

> [!CAUTION]
> Monitor `pg_replication_slots` lag continuously when running Debezium on PostgreSQL. If a connector stays disconnected for hours, PostgreSQL retains unconsumed WAL segments indefinitely until the primary database disk fills completely and halts all writes.

## Event-Time Processing and Bounded Watermarks

Mobile clients offline in tunnels routinely upload events minutes or hours after they occurred. Grouping aggregations by **processing time** (when Kafka received the byte) corrupts hourly revenue reports; grouping by **event time** requires **watermarks** to decide when a window is complete.

```java {4-8,10-14} title="src/main/java/com/acme/stream/CheckoutWindowJob.java"
WatermarkStrategy<CheckoutEvent> strategy = WatermarkStrategy
    .<CheckoutEvent>forBoundedOutOfOrderness(Duration.ofSeconds(45))
    .withTimestampAssigner((event, ts) -> event.occurredAtEpochMs())
    .withIdleness(Duration.ofMinutes(2));

DataStream<HourlyRevenue> totals = env
    .fromSource(kafkaSource, strategy, "checkout-events")
    .keyBy(CheckoutEvent::merchantId)
    .window(TumblingEventTimeWindows.of(Time.minutes(5)))
    .allowedLateness(Time.minutes(2))
    .sideOutputLateData(lateEventsTag)
    .aggregate(new RevenueAggregator());
```

Setting `withIdleness(Duration.ofMinutes(2))` prevents a quiet Kafka partition with zero traffic from holding back the global watermark across every active partition. Pairing `allowedLateness` with a `sideOutputLateData` sink guarantees late mobile events are routed to an [Apache Iceberg lakehouse table](/articles/apache-iceberg-parquet-and-lakehouse-tables) rather than silently dropped.

## Delivery Semantics and Pipeline Trade-Offs

| Guarantee | Mechanism | Latency Impact | Operational Complexity |
| :--- | :--- | :--- | :--- |
| **At-Least-Once + Idempotent Sink** | Consumer offsets + deterministic keys / `Idempotency-Key` | Lowest (no 2PC stalls) | Low; aligns with [idempotent API patterns](/articles/api-design-principles) |
| **Kafka Transactions (EOS)** | `isolation.level=read_committed` + epoch fencing | +5–20 ms per commit batch | High when spanning external DB sinks |
| **Debezium WAL CDC + Outbox** | Single DB transaction + `pgoutput` logical decoding | Sub-second WAL tailing | Requires replication slot & WAL disk alerts |

> [!TIP]
> Prefer **at-least-once delivery with idempotent downstream sinks** (`ON CONFLICT (event_id) DO NOTHING` or Iceberg `MERGE`) over distributed two-phase commit across heterogeneous systems. True end-to-end exactly-once is practical inside pure Kafka-to-Kafka topologies, but fragile once events leave the broker cluster.

## Dead-Letter Queues, Schema Evolution, and Rebalancing

Production streaming consumers inevitably encounter poison-pill payloads, schema drift, and rolling deploys:

1. **Enforce Schema Registry compatibility:** Require `BACKWARD_TRANSITIVE` compatibility in Confluent Schema Registry (Protobuf or Avro) so new consumers can always deserialize historical backlog topics during replays.
2. **Route deserialization errors to a DLQ:** Never block a partition indefinitely on a malformed message. Wrap deserializers to emit the raw bytes, exception stack, and source offset to `<topic>.dlq` while alerting on non-zero DLQ rate.
3. **Avoid stop-the-world consumer rebalances:** Configure `CooperativeStickyAssignor` and tune `max.poll.interval.ms` above your worst-case batch processing time so slow downstream writes do not eject healthy consumers from the group.
