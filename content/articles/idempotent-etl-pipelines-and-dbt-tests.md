---
title: "Idempotent ETL Pipelines and Production dbt Tests"
description: "Eliminate duplicate warehouse loads using atomic MERGE backfills, partition-scoped overwrites, dbt data contracts, and anomaly-checking tests."
date: "2026-07-04"
author: "Sanjay"
category: "Data"
subcategory: "Pipelines"
tags:
  - dbt
  - ETL
  - DataQuality
  - SQL
cover: "/images/idempotent-etl-pipelines-and-dbt-tests.webp"
coverAlt: "Idempotent dbt incremental model execution with partition overwrite and automated data contract tests"
published: true
featured: false
readingTime: auto
---

An analytical pipeline is only production-ready when you can re-run any historical date range three times in a row and produce the exact same row counts and dollar totals. Non-idempotent `INSERT INTO` jobs silently double-count revenue whenever an orchestrator retries after a transient warehouse timeout.

## Why Naive Incremental Models Corrupt Data

Standard incremental appends (`WHERE updated_at > (SELECT max(updated_at) FROM {{ this }})`) fail under two real-world conditions:

1. **Late-arriving source records:** An order updated at `23:58` might not arrive in your raw landing table until `00:07`, permanently falling behind the high-watermark timestamp.
2. **Partial retry duplication:** If a task fails mid-write without an atomic transaction or deterministic key replacement, retrying injects duplicate rows.

To guarantee strict idempotency, pair **sliding lookback windows** with either `delete+insert` partition replacement or atomic `MERGE` upserts.

```sql {2-7,15-21} title="models/marts/fct_daily_settlements.sql"
{{
  config(
    materialized='incremental',
    unique_key='settlement_id',
    incremental_strategy='merge',
    partition_by={'field': 'settled_date', 'data_type': 'date'},
    on_schema_change='fail'
  )
}}

WITH windowed AS (
  SELECT
    settlement_id,
    merchant_id,
    settled_date,
    net_amount_cents,
    updated_at
  FROM {{ ref('stg_stripe_settlements') }}
  {% if is_incremental() %}
  WHERE settled_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)
  {% endif %}
)
SELECT * FROM windowed
```

Setting `on_schema_change='fail'` prevents silent column drops from propagating upstream into downstream BI dashboards, while the 3-day sliding lookback captures late reversals and chargebacks deterministically. When targeting [Apache Iceberg lakehouse tables](/articles/apache-iceberg-parquet-and-lakehouse-tables), `insert_overwrite` scoped strictly to touched partitions is often faster and cheaper than full-table `MERGE`.

## Enforcing Data Contracts and Production dbt Tests

Schema tests (`not_null`, `unique`) catch basic structural mistakes, but production pipelines also need **referential integrity**, **freshness SLAs**, and **business-invariant assertions** before promoting new rows to analysts.

```yaml {5-12,16-24} title="models/marts/schema.yml"
models:
  - name: fct_daily_settlements
    config:
      contract:
        enforced: true
    columns:
      - name: settlement_id
        data_type: string
        constraints:
          - type: not_null
          - type: primary_key
        tests: [unique, not_null]
      - name: settled_date
        data_type: date
      - name: net_amount_cents
        data_type: bigint
        tests:
          - dbt_utils.accepted_range:
              min_value: 0
              inclusive: true
              severity: warn
```

> [!WARNING]
> Treat `severity: error` versus `severity: warn` intentionally. Blocking an entire morning warehouse run over a single anomalous refund row can break executive reporting SLAs, whereas failing silently on `unique` primary keys corrupts every downstream join.

## Incremental Strategy Trade-Offs

| Strategy | Idempotency Mechanism | Warehouse Compute Cost | Best Use Case |
| :--- | :--- | :--- | :--- |
| **`merge` on `unique_key`** | Upserts matching keys in place | Medium-High (scans target partition) | Mutable entities with updates/deletes |
| **`insert_overwrite` (Dynamic Partition)** | Atomically swaps entire date partitions | Low-Medium (no row-level lookup) | Immutable event logs and daily aggregates |
| **`delete+insert`** | Deletes matching keys/partitions, then inserts | Medium | Engines without native `MERGE` or clustered tables |

## Write-Audit-Publish (WAP) Pattern for Zero-Bad-Data Releases

For high-stakes financial marts, combine dbt tests with **Write-Audit-Publish**:

1. **Write** transformed output into a staging branch or temporary table (`fct_daily_settlements__stg`).
2. **Audit** row counts, reconciliation totals against source ledgers, and [SQL planner/index performance](/articles/postgres-query-planner-and-explain-analyze) on the staging artifact.
3. **Publish** atomically by swapping table references or merging the verified Iceberg branch into `main`.

> [!TIP]
> Add a **reconciliation singular test** (`tests/assert_settlement_totals_match_raw.sql`) that compares daily `SUM(net_amount_cents)` between your raw source and mart layer within a `0.01%` tolerance. It catches dropped partitions or broken `LEFT JOIN` fan-outs that row-level `not_null` checks never detect.

## Handling Multi-Day Backfills Without Warehouse Spikes

Recomputing three years of historical data in a single `dbt run --full-refresh` regularly blows past warehouse memory quotas and starves interactive BI dashboards. Design every incremental model to accept parameterized backfill windows (`--vars '{start_date: "2026-01-01", end_date: "2026-02-01"}'`):

- **Chunk backfills by month or week:** Orchestrate Airflow or Dagster mapped tasks per partition range with bounded concurrency (`max_active_tis_per_dag: 4`), keeping query slots predictable.
- **Separate ingestion timestamps from business timestamps:** Always partition and filter lookback windows on immutable `ingested_at` when pulling raw CDC tables so retroactively backdated source records are never skipped during incremental catches.
- **Clone before destructive migrations:** Use zero-copy warehouse cloning (`CREATE TABLE prod_backup CLONE prod_mart`) before executing schema-breaking full refreshes so rollback takes seconds rather than hours.
