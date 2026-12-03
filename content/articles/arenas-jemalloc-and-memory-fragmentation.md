---
title: "Arenas, jemalloc, and Memory Fragmentation"
description: "Diagnose RSS growth from external fragmentation using jemalloc size classes, thread caches, dirty page purging, and profiling heap snapshots in production."
date: "2026-06-10"
author: "Sanjay"
category: "Systems"
subcategory: "Memory"
tags:
  - Memory
  - jemalloc
  - Allocators
  - Performance
cover: "/images/arenas-jemalloc-and-memory-fragmentation.webp"
coverAlt: "Visualization of jemalloc arenas, thread-local caches, slab size classes, and dirty page purging"
published: true
featured: false
readingTime: auto
---

A long-running C++ or Rust service reports 400 MiB of live objects in application metrics, yet Linux RSS climbs past 3.2 GiB until the [cgroups v2 OOM killer](/articles/linux-cgroups-v2-and-namespaces-internals) terminates the pod. There is no classic memory leak—every pointer was freed. The culprit is **fragmentation and delayed physical page reclamation** inside the user-space heap allocator.

## Internal vs. External Fragmentation

Heap allocators manage virtual memory in coarse OS pages (typically 4 KiB or 2 MiB hugepages) while applications allocate objects ranging from 16 bytes to several megabytes:

- **Internal fragmentation**: Wasted bytes *inside* an allocated slot because the allocator rounds requests up to discrete size classes (e.g., a 65-byte request placed in an 80-byte bin).
- **External fragmentation**: Free bytes scattered across partially occupied 4 KiB pages. As long as **even one live 32-byte object** remains pinned on a slab page, the allocator cannot `madvise(MADV_DONTNEED)` that page back to the kernel.

## How jemalloc Balances Concurrency and Footprint

General-purpose `glibc` `ptmalloc2` scales poorly under high thread counts when threads contend on arena locks or leave fragmented heaps behind. `jemalloc` solves lock contention using a hierarchy of **arenas**, **thread caches (`tcache`)**, and **geometric size classes**:

| Component | Scope | Primary Role | Fragmentation Risk |
| :--- | :--- | :--- | :--- |
| **`tcache`** | Per-thread | Lock-free fast path for small/medium alloc/free | Holds idle freed objects if threads sleep |
| **Bins & Slabs** | Per-arena | Fixed-size runs divided by exact size classes | Low internal waste (~12.5% max), slab pinning |
| **Extents** | Per-arena | Contiguous chunks coalesced via pairing/red-black trees | Dirty/muzzy pages waiting for decay timers |
| **Arenas** | `4 * ncpus` default | Shards lock domains across CPU cores | More arenas = less contention, higher baseline RSS |

Each size class in `jemalloc` spaces bins roughly geometrically (4 sub-classes per power of two: e.g., 64, 80, 96, 112, 128 bytes), bounding internal fragmentation overhead while keeping bin counts manageable.

```c {4-10} title="src/alloc/jemalloc_stats.c"
#include <jemalloc/jemalloc.h>
#include <stdio.h>

void log_allocator_footprint(void) {
    uint64_t epoch = 1;
    size_t sz = sizeof(epoch), allocated = 0, resident = 0;
    mallctl("epoch", NULL, NULL, &epoch, sz); // Refresh cached stats
    mallctl("stats.allocated", &allocated, &sz, NULL, 0);
    mallctl("stats.resident", &resident, &sz, NULL, 0);
    fprintf(stderr, "live=%zu MiB rss=%zu MiB ratio=%.2fx\n",
            allocated >> 20, resident >> 20, (double)resident / (allocated ? allocated : 1));
}
```

> [!NOTE]
> Always write to the `epoch` `mallctl` before reading `stats.allocated` or `stats.resident`. Without advancing `epoch`, `jemalloc` returns stale cached counters from the previous telemetry sample.

## Controlling Dirty Page Decay and Arena Count

By default, `jemalloc` retains freed pages in two decay queues—**dirty** (still backed by physical RAM) and **muzzy** (`MADV_FREE`, lazily reclaimed by the kernel under global pressure)—for 10 seconds (`dirty_decay_ms:10000,muzzy_decay_ms:10000`). Under container memory limits, `MADV_FREE` pages still count toward cgroup RSS until kernel reclaim runs, triggering premature OOM kills.

Tune `MALLOC_CONF` via environment variables to return unused physical pages aggressively and cap arena sprawl:

```bash {2-4} title="Production jemalloc configuration for latency-sensitive containers"
export MALLOC_CONF="narenas:4,dirty_decay_ms:2000,muzzy_decay_ms:0,background_thread:true"
./bin/storage-engine
```

- **`background_thread:true`**: Offloads `madvise(MADV_DONTNEED)` syscalls onto dedicated background purgers so request-handling worker threads never stall flushing dirty extents.
- **`muzzy_decay_ms:0`**: Skips `MADV_FREE` and purges directly with `MADV_DONTNEED`, keeping container RSS metrics accurate.
- **`narenas:4`**: Constrains arena proliferation on high-core hosts where only a handful of cores are allocated via `cpu.max` quotas.

> [!WARNING]
> Setting `dirty_decay_ms:0` eliminates retained dirty pages completely, but forces synchronous `madvise` + minor page faults on every bursty allocation cycle—often adding 15–30% CPU overhead on alloc-heavy workloads.

## Profiling Fragmentation with Heap Snapshots

When RSS diverges from `stats.allocated` by more than `1.5x`, enable sampling-based heap profiling (`prof:true`) without recompiling:

```bash {1,4} title="Capture and diff jemalloc heap profiles"
MALLOC_CONF="prof:true,lg_prof_interval:30,prof_prefix:/tmp/jeprof" ./bin/worker
# Generate call-graph PDF showing which allocation sites pin slabs
jeprof --show_bytes --pdf ./bin/worker /tmp/jeprof.*.heap > heap-diff.pdf
```

### Arena Isolation for Long-Lived vs. Ephemeral Data

If a workload mixes long-lived caches (e.g., [LSM-tree block caches](/articles/lsm-trees-wal-and-compaction-strategies)) with short-lived request buffers, a single long-lived cache entry landing on a slab pins dozens of freed request slots around it. Route long-lived allocations into an explicit custom arena via `mallctl("arenas.create", ...)` and `mallocx(size, MALLOCX_ARENA(cache_arena))`. Separating lifetimes physically across arenas stops ephemeral traffic from interleaving with permanent state—often cutting production RSS by 30–50% with zero algorithmic changes. This same lifetime-segregation principle also powers AST and syntax-tree arenas in [Incremental Parsing and Bytecode Compilers](/articles/incremental-parsing-and-bytecode-compilers).
