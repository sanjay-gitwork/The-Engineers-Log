---
title: "LSM-Trees, WAL, and Compaction Strategies"
description: "Understand write amplification, memtable flushing, SSTable bloom filters, and leveled versus tiered compaction trade-offs in modern LSM storage engines."
date: "2026-06-07"
author: "Sanjay"
category: "Systems"
subcategory: "Storage"
tags:
  - Storage
  - LSM-Tree
  - Databases
  - Systems
cover: "/images/lsm-trees-wal-and-compaction-strategies.webp"
coverAlt: "LSM-tree write path through WAL, MemTable, and multi-level SSTable compaction"
published: true
featured: false
readingTime: auto
---

Traditional B+Trees update fixed-size 4–16 KiB pages in place, turning random writes into scattered disk seeks and high write amplification when only a single 100-byte row changes. Log-Structured Merge-trees (LSM-trees)—the engine behind RocksDB, Pebble, Cassandra, and ScyllaDB—invert this trade-off by converting all mutations into **sequential append-only writes**.

## The Write Path: WAL + MemTable

Every `Put(key, value)` or `Delete(key)` (recorded as a **tombstone**) follows a strictly sequential two-step path:

1. **Write-Ahead Log (WAL)**: Append the mutation record with a CRC32C checksum to an on-disk log file (`fsync`ed per batch or group commit) for crash durability.
2. **MemTable**: Insert the key-value pair into an in-memory concurrent skiplist sorted by key.

Once the active MemTable crosses its size threshold (typically 64 MiB), it becomes **immutable**, a fresh MemTable + WAL pair is allocated, and a background thread flushes the immutable MemTable sequentially into an immutable **Level 0 (L0) SSTable** on disk.

```rust {5-13} title="src/engine/write_batch.rs"
pub fn commit_batch(&mut self, batch: &WriteBatch, sync: bool) -> Result<(), StorageError> {
    let encoded = batch.encode_with_crc32c();
    // Sequential append guarantees crash recovery without random I/O
    self.wal.append(&encoded)?;
    if sync {
        self.wal.sync_data()?;
    }
    for (key, op) in batch.iter() {
        self.active_memtable.insert(key, op);
    }
    if self.active_memtable.approx_bytes() >= self.opts.memtable_size_bytes {
        self.rotate_memtable()?;
    }
    Ok(())
}
```

> [!NOTE]
> Deletions in an LSM-tree do not free disk space immediately. Writing a tombstone actually *adds* bytes until compaction merges that tombstone down to the bottommost level and drops the shadowed value.

## The Read Path and Bloom Filters

Because updates append rather than overwrite, a key's latest version may reside in the active MemTable, an immutable MemTable, any overlapping L0 SSTable, or levels `L1..Ln`. Checking every SSTable on disk would destroy read latency.

Storage engines mitigate read amplification with three per-SSTable structures:
- **Sparse Index & Fence Pointers**: Kept in memory to binary-search the exact 4 KiB data block containing a key range.
- **Block Cache**: An LRU/Clock cache (often isolated in its own [jemalloc arena](/articles/arenas-jemalloc-and-memory-fragmentation)) holding hot uncompressed data blocks.
- **Per-SSTable Bloom Filters**: Compact bit arrays (~10 bits/key for a ~1% false-positive rate) that rule out non-existent keys in memory without touching NVMe storage.

## Compaction Strategies: Leveled vs. Tiered

Without background compaction, SSTables accumulate indefinitely, degrading reads and wasting space on overwritten keys and tombstones. Compaction trades background I/O and CPU for bounded read latency and reclaimed disk space—captured by the **RUM Conjecture** (Read, Update/Write, and Memory/Space amplification).

| Strategy | Write Amplification | Read Amplification | Space Amplification | Best Workload |
| :--- | :--- | :--- | :--- | :--- |
| **Size-Tiered (STCS)** | Low (`~4x–10x`) | High (many overlapping runs) | High (needs up to 50% free disk) | Append-heavy time-series, logging |
| **Leveled (LCS)** | High (`~10x–30x`) | Low (disjoint key ranges in `L1+`) | Low (`~1.1x`) | Point lookups, mixed OLTP, bounded SSD |
| **FIFO** | Lowest (`~1x`) | Bounded by file count | Bounded by TTL cap | Ephemeral caches with strict TTL |

### How Leveled Compaction Bounds Space and Reads

In **Leveled Compaction** (RocksDB default), `L0` allows overlapping key ranges because files come straight from MemTable flushes. Every level `L1..Ln` has a capacity 10x larger than the previous level (`L1 = 256 MiB`, `L2 = 2.5 GiB`, `L3 = 25 GiB`) and enforces **strictly non-overlapping key ranges** across its SSTables.

When `L1` exceeds its byte budget, compaction picks one `L1` SSTable and merges it with *only* the overlapping key-range SSTables in `L2`—producing fresh `L2` files while deleting inputs.

```ini {3-8} title="config/rocksdb-oltp.ini"
[CFOptions "default"]
compaction_style=kCompactionStyleLevel
write_buffer_size=67108864
max_bytes_for_level_base=268435456
max_bytes_for_level_multiplier=10
level0_file_num_compaction_trigger=4
level0_slowdown_writes_trigger=20
level0_stop_writes_trigger=36
```

> [!WARNING]
> If foreground ingestion outpaces background compaction, L0 files pile up until hitting `level0_stop_writes_trigger`, causing sudden multi-second write stalls. Allocate dedicated compaction threads and rate-limit compaction I/O so tail read latency stays predictable.

### Architectural Trade-Offs on Modern NVMe

- **Dynamic level sizing (`level_compaction_dynamic_level_bytes`)**: Computes `L1..Ln-1` caps backward from the actual size of the bottommost level, preventing small databases from over-amplifying writes through empty upper levels.
- **Range deletes and tombstone scans**: Heavy queue workloads that delete contiguous key prefixes create "tombstone mines" that slow range scans; use prefix seek bounds or periodic manual range compactions, and design schemas so [scalable service queues](/articles/building-scalable-applications) avoid using an LSM engine as a FIFO table.
