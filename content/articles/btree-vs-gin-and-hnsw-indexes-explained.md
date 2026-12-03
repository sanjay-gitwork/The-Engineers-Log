---
title: "B-Tree vs GIN and HNSW Indexes in PostgreSQL"
description: "Choose the right PostgreSQL index structure across B-Tree range scans, GIN JSONB inverted lists, and pgvector HNSW graphs for latency and RAM."
date: "2026-07-01"
author: "Sanjay"
category: "Data"
subcategory: "Indexing"
tags:
  - PostgreSQL
  - Indexing
  - pgvector
  - HNSW
cover: "/images/btree-vs-gin-and-hnsw-indexes-explained.webp"
coverAlt: "Comparison diagram of PostgreSQL B-Tree balanced pages, GIN inverted posting lists, and HNSW vector graphs"
published: true
featured: false
readingTime: auto
---

Adding the wrong index type in PostgreSQL does more than waste disk space—it can bloat write-ahead logs, stall `INSERT` throughput by 5x, and still leave the [PostgreSQL query planner](/articles/postgres-query-planner-and-explain-analyze) falling back to sequential scans. Understanding how **B-Tree**, **GIN**, and **HNSW** store pointers on disk lets you match each access pattern to the right data structure.

## B-Tree: The Workhorse for Scalar Equality and Ranges

PostgreSQL's default **B-Tree** stores sorted keys in balanced 8 KB pages with doubly-linked leaf siblings. It accelerates `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, and `ORDER BY` queries in `O(log N)` page reads.

- **Leftmost-prefix rule:** A composite index on `(tenant_id, status, created_at)` serves queries filtering `tenant_id` alone or `(tenant_id, status)`, but **cannot** efficiently serve a query filtering solely on `created_at`.
- **Covering indexes (`INCLUDE`):** Appending non-key columns via `INCLUDE (total_cents)` enables **Index-Only Scans** without bloating upper B-Tree branch pages.

## GIN: Inverted Lists for JSONB, Arrays, and Full-Text

A B-Tree cannot index keys nested inside a `JSONB` document or elements of a `TEXT[]` array. **Generalized Inverted Indexes (GIN)** break composite values into individual tokens and map each token to a sorted list (or posting tree) of heap tuple IDs (`ctid`).

```sql {2-4,7-9,12-16} title="migrations/024_indexes_comparison.sql"
-- 1. Partial composite B-Tree for active tenant queues
CREATE INDEX CONCURRENTLY idx_orders_active_queue
  ON orders (tenant_id, created_at DESC)
  WHERE status = 'pending';

-- 2. GIN with jsonb_path_ops (~50% smaller than default jsonb_ops)
CREATE INDEX CONCURRENTLY idx_events_attrs_gin
  ON events USING gin (attributes jsonb_path_ops);

-- 3. HNSW vector similarity index for 1536-dim embeddings (cosine distance)
CREATE INDEX CONCURRENTLY idx_docs_embedding_hnsw
  ON knowledge_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
```

Using `jsonb_path_ops` hashes each JSON path+value pair rather than indexing every standalone key, cutting GIN index size roughly in half for `@>` containment queries (`WHERE attributes @> '{"plan": "enterprise"}'`).

> [!WARNING]
> Standard GIN updates are expensive under heavy writes. PostgreSQL buffers new entries in a `pending_list` (`fastupdate = on`) and flushes them in batches—which causes sudden tail-latency spikes when one unlucky `INSERT` triggers the cleanup flush. Monitor `gin_pending_list_limit` on write-heavy tables.

## HNSW: Approximate Nearest Neighbors for Embeddings

Exact vector similarity (`ORDER BY embedding <=> $1`) requires scanning every row. **Hierarchical Navigable Small World (HNSW)** graphs (`pgvector`) build multi-layered proximity graphs where top layers take long-range hops and bottom layers refine local neighbors in sub-10 ms time.

Unlike `IVFFlat`, HNSW requires no pre-training step and maintains high recall even as rows stream in—at the cost of **significant RAM consumption**:

1. **`m` (default `16`):** Maximum bidirectional links per node per layer. Increasing `m` boosts recall on dense datasets at roughly linear memory cost.
2. **`ef_construction` (default `64`):** Candidate list width during build; higher values improve graph quality without affecting runtime RAM, only build time.
3. **`hnsw.ef_search` (runtime):** Set per query (`SET LOCAL hnsw.ef_search = 100`) to trade a few milliseconds of latency for higher recall.

## Architectural Trade-Offs Across Index Types

| Index Type | Ideal Operators | Write Overhead | Memory Sensitivity | Exactness |
| :--- | :--- | :--- | :--- | :--- |
| **B-Tree** | `=`, `<`, `>`, `BETWEEN`, `ORDER BY` | Low | Low (hot upper pages in `shared_buffers`) | 100% Exact |
| **GIN (`jsonb_path_ops`)** | `@>`, `&&`, `@@` (`tsvector`) | Medium-High (posting list merges) | Medium | 100% Exact |
| **HNSW (`pgvector`)** | `<=>` (cosine), `<->` (L2) | High (graph edge rewiring) | Very High (graph should fit in RAM) | Approximate (95–99%+ recall) |

> [!CAUTION]
> Never combine `WHERE tenant_id = $1 ORDER BY embedding <=> $2 LIMIT 10` naively without testing recall. If `tenant_id = $1` matches only 0.5% of rows, HNSW traverses the global graph and post-filters out 99.5% of candidates—often returning fewer than 10 results unless you enable `pgvector` iterative scans (`hnsw.iterative_scan = relaxed_order`) or partition the table by tenant.

> [!TIP]
> Always pass `CONCURRENTLY` when adding indexes to live tables (keeping in mind encrypted columns from [envelope encryption schemas](/articles/envelope-encryption-and-kms-key-rotation) cannot be indexed for range/similarity searches without blind indexes). `CONCURRENTLY` avoids holding `ShareLock` across the entire table build while production writes continue uninterrupted.
