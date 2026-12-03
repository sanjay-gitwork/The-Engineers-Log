---
title: "Apache Iceberg, Parquet, and Lakehouse Tables"
description: "Architect ACID lakehouse tables with Apache Iceberg metadata trees, Parquet row-group pruning, hidden partitioning, and compaction trade-offs."
date: "2026-07-10"
author: "Sanjay"
category: "Data"
subcategory: "Warehousing"
tags:
  - Iceberg
  - Parquet
  - Lakehouse
  - DataEngineering
cover: "/images/apache-iceberg-parquet-and-lakehouse-tables.webp"
coverAlt: "Apache Iceberg snapshot metadata tree pointing to columnar Apache Parquet files in object storage"
published: true
featured: false
readingTime: auto
---

Legacy Hive-style data lakes broke down under concurrent writers because directory listings (`s3://bucket/dt=2026-07-10/`) were neither atomic nor isolated. **Apache Iceberg** brings serializable ACID transactions, schema evolution, and time-travel directly onto immutable **Apache Parquet** files in object storage by tracking table state through an atomic metadata tree instead of directory scans.

## How Iceberg Metadata Trees Enable ACID Commits

Every Iceberg write creates a new immutable **snapshot** rather than mutating existing files in place:

1. **Catalog Pointer:** A lightweight catalog (AWS Glue, Nessie, or Polaris) atomically swaps the current `metadata.json` pointer using Compare-And-Swap (CAS).
2. **Manifest Lists & Manifest Files:** `metadata.json` references a manifest list, which points to manifest files storing per-file partition bounds and column-level min/max statistics.
3. **Parquet Data Files:** Individual columnar Parquet files hold compressed data organized into row groups (typically 128 MB) and column chunks.

```sql {1-6,8-12} title="sql/iceberg_events_ddl.sql"
CREATE TABLE lakehouse.prod.checkout_events (
  event_id STRING,
  tenant_id BIGINT,
  event_ts TIMESTAMP,
  amount_cents BIGINT,
  payload_json STRING
)
USING iceberg
PARTITIONED BY (days(event_ts), bucket(16, tenant_id))
TBLPROPERTIES (
  'format-version' = '2',
  'write.parquet.compression-codec' = 'zstd',
  'write.delete.mode' = 'merge-on-read'
);
```

Notice `PARTITIONED BY (days(event_ts), bucket(16, tenant_id))`. Iceberg's **hidden partitioning** automatically derives partition values from `event_ts` at write time and rewrites `WHERE event_ts >= '2026-07-01'` queries to prune partitions at read time—eliminating the classic Hive bug where analysts forgot to filter on a redundant `dt` string column.

## Parquet Row-Group Pruning and Z-Ordering

Even inside surviving partitions, query engines like Trino, Spark, and DuckDB skip up to 95% of bytes on S3 by checking Parquet footer min/max statistics per row group. However, random ingestion order causes overlapping min/max ranges across every file.

- **Sort on high-selectivity filters:** Sorting files locally or running Iceberg **Z-Order compaction** across `(tenant_id, event_ts)` clusters matching values into tight row groups.
- **Keep Parquet files between 128 MB and 512 MB:** Thousands of 2 MB files produced by streaming sinks overwhelm S3 request quotas and inflate manifest scanning latency.

> [!WARNING]
> Streaming ingestors writing every 30 seconds from [Kafka CDC pipelines](/articles/kafka-partitioning-watermarks-and-cdc) generate massive small-file fragmentation and orphan delete files. Schedule asynchronous `rewrite_data_files` and `expire_snapshots` jobs before read performance degrades.

## Copy-on-Write vs. Merge-on-Read Trade-Offs

Iceberg format v2 supports two strategies for `UPDATE`, `DELETE`, and `MERGE` operations:

| Strategy | Write Amplification | Read Latency | Best Workload |
| :--- | :--- | :--- | :--- |
| **Copy-on-Write (CoW)** | High (rewrites entire Parquet file) | Fast (zero merge overhead at query time) | Hourly/daily batch ETL and [idempotent dbt MERGE pipelines](/articles/idempotent-etl-pipelines-and-dbt-tests) |
| **Merge-on-Read (MoR)** | Low (writes small equality/positional delete files) | Slower until compacted | High-frequency CDC upserts and GDPR row deletions |

```sql {1-6} title="maintenance/iceberg_compaction.sql"
CALL lakehouse.system.rewrite_data_files(
  table => 'prod.checkout_events',
  strategy => 'sort',
  sort_order => 'tenant_id ASC, event_ts ASC',
  options => map('target-file-size-bytes', '268435456')
);

CALL lakehouse.system.expire_snapshots(
  table => 'prod.checkout_events',
  older_than => TIMESTAMP '2026-07-03 00:00:00',
  retain_last => 5
);
```

> [!TIP]
> Always retain at least 3–5 recent snapshots and set `older_than` past your longest running query SLA (typically 24–72 hours). Expiring snapshots prematurely breaks active readers and removes time-travel rollback safety after faulty deploys.

## Safe Schema Evolution Without Rewriting Petabytes

Unlike Parquet-only directories where renaming a column breaks historical files, Iceberg tracks every column by an immutable **integer field ID**. Renaming `amount_cents` to `gross_amount_cents` or widening an `INT` to `BIGINT` updates only `metadata.json` in milliseconds—zero data files are rewritten, while older snapshots remain queryable cleanly.

## Branching, Tagging, and Puffin Deletion Vectors

Modern Iceberg catalogs also support Git-like **table branches and tags** plus **Puffin statistics sidecars** (`NDV` sketches and Bloom filters) that optimize multi-engine query planning:

- **Snapshot tagging for compliance:** Tag monthly financial closes (`CREATE TAG fy26_q2_close`) so audit queries read an immutable point-in-time snapshot even as daily `expire_snapshots` jobs prune intermediate operational commits.
- **Orphan file cleanup discipline:** Pair snapshot expiration with `remove_orphan_files` using a safety window of at least 3 days (`older_than`), ensuring aborted Spark or Flink tasks leave zero lingering Parquet blobs inflating S3 storage bills while never deleting files from an in-flight writer.
