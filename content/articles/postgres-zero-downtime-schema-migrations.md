---
title: "Zero-Downtime PostgreSQL Schema Migrations"
description: "Learn expand-and-contract patterns, lock_timeout guards, CONCURRENTLY index builds, and backfill batching for safe PostgreSQL migrations in production."
date: "2026-08-28"
author: "Sanjay"
category: "Engineering"
subcategory: "Databases"
tags:
  - PostgreSQL
  - Databases
  - Migrations
  - Reliability
cover: "/images/postgres-zero-downtime-schema-migrations.webp"
coverAlt: "Architectural diagram of zero-downtime PostgreSQL expand and contract database migration phases"
published: true
featured: false
readingTime: auto
faq:
  - question: "Why does ALTER TABLE ADD COLUMN with a lock cause an outage even when fast?"
    answer: "ALTER TABLE requires an ACCESS EXCLUSIVE lock. If a long-running analytics query holds a read lock, the migration queues behind it—and every subsequent SELECT or INSERT queues behind the pending ACCESS EXCLUSIVE lock."
  - question: "Can CREATE INDEX CONCURRENTLY run inside a migration transaction?"
    answer: "No. PostgreSQL forbids concurrent index creation inside an explicit BEGIN/COMMIT block, so migration runners must support non-transactional migration files."
---

An `ALTER TABLE` statement that finishes in 12 milliseconds on a staging database can take down production for ten minutes. The culprit is rarely the cost of modifying metadata itself—it is PostgreSQL's lock queue.

When a migration acquires an `ACCESS EXCLUSIVE` lock, it waits behind any active query holding even a weak `ACCESS SHARE` lock. Meanwhile, every incoming application read and write queues behind the waiting `ALTER TABLE`, exhausting connection pools within seconds. Safe production migrations in [scalable application architectures](/articles/building-scalable-applications) treat schema evolution as a multi-phase deployment protocol rather than a single SQL script.

## Guard Every DDL Statement with `lock_timeout`

Never run unbounded DDL in production. Set a short `lock_timeout` alongside `statement_timeout` so the migration aborts cleanly instead of building a pileup of blocked application queries, then retry with exponential backoff from your deployment job.

```sql title="migrations/20260828_01_add_billing_tier.sql" {1-3,6-8}
SET lock_timeout = '2s';
SET statement_timeout = '10s';

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS billing_tier TEXT;

-- Validate constraints in two steps to avoid full-table ACCESS EXCLUSIVE scans
ALTER TABLE organizations
  ADD CONSTRAINT organizations_billing_tier_check
  CHECK (billing_tier IN ('free', 'pro', 'enterprise')) NOT VALID;
```

> [!CAUTION]
> Adding a `CHECK` constraint or `NOT NULL` directly without `NOT VALID` forces PostgreSQL to scan the entire table while holding an `ACCESS EXCLUSIVE` lock, blocking all reads and writes for the duration of the scan.

Once the `NOT VALID` constraint is committed, new writes are immediately enforced while existing rows remain unscanned. A subsequent `ALTER TABLE organizations VALIDATE CONSTRAINT organizations_billing_tier_check;` only needs a `SHARE UPDATE EXCLUSIVE` lock, which permits concurrent `SELECT`, `INSERT`, `UPDATE`, and `DELETE` traffic.

## Build Indexes Without Blocking Writes

Standard `CREATE INDEX` acquires a `SHARE` lock that blocks all writes until the entire B-tree is built. Always use `CREATE INDEX CONCURRENTLY` on live tables, and configure your migration runner to execute it outside a transaction block.

```sql title="migrations/20260828_02_idx_invoices_org_status.sql" {1,4-6}
-- migrate:no-transaction
SET statement_timeout = '0';
SET lock_timeout = '2s';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_invoices_org_status
  ON invoices (organization_id, status)
  WHERE archived_at IS NULL;
```

> [!WARNING]
> If `CREATE INDEX CONCURRENTLY` fails due to a deadlock or unique violation, PostgreSQL leaves behind an `INVALID` index that still incurs write overhead without serving queries. Inspect `pg_index.indisvalid` and run `DROP INDEX CONCURRENTLY` before retrying.

## The Expand-and-Contract Protocol

Renaming or splitting a column in place breaks rolling deployments because old and new application pods run simultaneously. Use the four-stage expand-and-contract pattern instead, which pairs naturally with [transactional outbox event schemas](/articles/transactional-outbox-and-kafka-events).

| Phase | Database Change | Application State | Rollback Risk |
| :--- | :--- | :--- | :--- |
| 1. Expand | Add nullable new column / table | Reads old, writes old | Zero |
| 2. Dual-Write | Add trigger or app-level dual write | Reads old, writes old + new | Low |
| 3. Backfill & Switch | Batch backfill, validate constraints | Reads new (fallback old), writes both | Low |
| 4. Contract | Drop old column after soak window | Reads and writes new only | Requires backup restore |

### Batch Backfills Without Autovacuum Starvation

Updating millions of rows in a single `UPDATE` statement generates massive WAL volume, saturates replication slots, and triggers table bloat. Instead, iterate over primary-key ranges in small chunks with an explicit pause so autovacuum can reclaim dead tuples:

- Keep batch sizes between `1,000` and `5,000` rows based on row width and index count.
- Filter with `WHERE id > $last_id AND id <= $last_id + $batch_size AND new_col IS NULL` to make batches idempotent.
- Monitor `pg_stat_replication` lag and throttle sleep intervals automatically if replica delay exceeds `500ms`.

```ts title="scripts/backfill-billing-tier.ts" {9-17,22}
async function backfillBatch(db: Pool, lastId: number, batchSize = 2000) {
  const { rows } = await db.query<{ max_id: number; updated: number }>(
    `WITH batch AS (
       SELECT id FROM organizations
       WHERE id > $1 AND billing_tier IS NULL
       ORDER BY id ASC
       LIMIT $2
     ),
     updated AS (
       UPDATE organizations o
       SET billing_tier = COALESCE(o.legacy_plan, 'free')
       FROM batch b
       WHERE o.id = b.id
       RETURNING o.id
     )
     SELECT COALESCE(MAX(id), $1) AS max_id, COUNT(*)::int AS updated FROM updated`,
    [lastId, batchSize],
  );
  return rows[0];
}
```

### Trade-offs: Triggers vs. Application Dual-Writes

Database triggers guarantee every writer—including ad-hoc admin scripts—populates the new column, eliminating drift during Phase 2. However, triggers hide control flow from application engineers and add per-row PL/pgSQL overhead. Application-level dual writes keep business logic explicit in version control, making them preferable when only one service owns the table; choose triggers only when multiple legacy services mutate the same table directly.

> [!TIP]
> Wait at least one full deployment cycle (24–72 hours) after Phase 3 before executing Phase 4's `DROP COLUMN`. Keeping the contract migration in a separate PR preserves instant rollback capability without touching database state.
