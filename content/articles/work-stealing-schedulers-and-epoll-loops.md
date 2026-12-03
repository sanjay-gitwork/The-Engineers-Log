---
title: "Work-Stealing Schedulers and epoll Loops"
description: "Learn how Chase-Lev work-stealing deques, epoll edge-triggered readiness queues, and cooperative task budgets keep async runtimes fast under skewed load."
date: "2026-06-04"
author: "Sanjay"
category: "Systems"
subcategory: "Scheduling"
tags:
  - Scheduling
  - Async
  - epoll
  - Concurrency
cover: "/images/work-stealing-schedulers-and-epoll-loops.webp"
coverAlt: "Multi-core work-stealing scheduler with local Chase-Lev deques and epoll reactor"
published: true
featured: false
readingTime: auto
---

High-concurrency runtimes like Tokio, Go's `netpoller`, and Java's `ForkJoinPool` multiplex hundreds of thousands of logical tasks across a small pool of OS threads—typically one per CPU core. Achieving both low tail latency and near-linear core scaling requires pairing non-blocking **kernel I/O readiness (`epoll`/`io_uring`)** with a cache-friendly **work-stealing task scheduler**.

## Reactor Fundamentals: Level- vs. Edge-Triggered `epoll`

On Linux, an `epoll` instance monitors thousands of socket file descriptors in `O(1)` per ready event rather than scanning entire fd arrays like `select` or `poll`. How the kernel notifies your event loop depends on the trigger mode:

| Trigger Mode | Kernel Behavior | Drain Requirement | Runtime Trade-Off |
| :--- | :--- | :--- | :--- |
| **Level-Triggered (LT)** | Fires whenever fd buffer is readable/writable | Partial reads safe; fires again next `epoll_wait` | Extra syscalls to `epoll_ctl` if write readiness stays high |
| **Edge-Triggered (`EPOLLET`)** | Fires *only* on state transitions (empty -> non-empty) | Must drain with `read()`/`write()` until `EAGAIN` | Fewer `epoll_ctl` calls; bugs cause silent socket hangs |

Production runtimes almost universally pick `EPOLLET` combined with `EPOLLONESHOT` (or equivalent atomic readiness flags) so an active connection is never woken concurrently on two worker threads.

```c {4-9,13-17} title="src/reactor/epoll_et_read.c"
#include <errno.h>
#include <sys/epoll.h>
#include <unistd.h>

int drain_edge_triggered(int fd, char *buf, size_t cap) {
    for (;;) {
        ssize_t n = read(fd, buf, cap);
        if (n > 0) { process_bytes(buf, (size_t)n); continue; }
        if (n == 0) return 0; // Peer closed connection cleanly
        if (errno == EAGAIN || errno == EWOULDBLOCK) return 1; // Fully drained
        if (errno == EINTR) continue;
        return -1;
    }
}
```

> [!WARNING]
> Failing to drain until `EAGAIN` under `EPOLLET` leaves unread bytes sitting in the kernel socket buffer with zero future notifications—manifesting as phantom request timeouts under load.

## Work-Stealing with Chase-Lev Deques

A naive global task queue behind a single mutex collapses under multi-core contention. Instead, each worker thread owns a **bounded local deque** (commonly a lock-free Chase-Lev ring buffer) plus an overflow **global injection queue**:

1. **Owner thread (LIFO local access)**: Pushes and pops newly spawned tasks from the **bottom** of its own deque. LIFO preserves hot L1/L2 CPU cache lines when a parent task wakes a child task immediately.
2. **Thief threads (FIFO stealing)**: When a worker runs out of local work, it picks a random victim worker and steals half of the tasks from the **top** of the victim's deque—grabbing older, coarser-grained tasks while minimizing CAS contention with the victim's bottom pointer.
3. **LIFO slot optimization**: Many runtimes keep a single-slot LIFO fast path outside the deque for direct task-to-task handoffs (e.g., socket reader waking parser), bypassing atomic queue operations entirely.

```rust {5-13} title="src/scheduler/worker_loop.rs"
fn next_task(worker: &mut WorkerState, global: &GlobalQueue) -> Option<Task> {
    // 1. Hot LIFO slot (thread-local, zero atomics)
    if let Some(t) = worker.lifo_slot.take() {
        return Some(t);
    }
    // 2. Local deque pop from bottom (owner-only end)
    if let Some(t) = worker.local_deque.pop() {
        return Some(t);
    }
    // 3. Batch steal from global queue or random sibling deque top
    global.steal_batch_into(&mut worker.local_deque)
        .or_else(|| steal_from_random_peer(worker))
}
```

## Preventing Starvation with Cooperative Budgets

A single `EPOLLET` socket flooded with pipelined HTTP requests—or a pure-CPU future—can monopolize a worker thread indefinitely if `poll()` never returns `Pending`. Modern async runtimes enforce **cooperative preemption**:

- **Per-tick poll budget**: Each worker grants a task a budget (e.g., 128 I/O polls or readiness yields) before forcing a yield back to the scheduler queue.
- **Periodic global & reactor checks**: Every ~61 local ticks, a worker polls the global injection queue and runs a non-blocking `epoll_wait(timeout=0)` check even when its local deque is busy, ensuring new network packets are never starved by CPU-bound local chains.

> [!TIP]
> Never run blocking filesystem I/O, synchronous DNS lookups (`getaddrinfo`), or mutex-heavy compression inside reactor worker threads. Offload blocking calls to a dedicated blocking pool so worker threads stay non-blocking, and monitor scheduler queue latency alongside [cgroups v2 CPU throttling](/articles/linux-cgroups-v2-and-namespaces-internals) and [backpressure boundaries](/articles/building-scalable-applications).

### Architectural Trade-Offs: Work-Stealing vs. Thread-per-Core

- **Work-stealing** balances skewed workloads automatically when one connection triggers expensive work, at the cost of occasional cross-core cache misses and atomic synchronization.
- **Thread-per-core (shared-nothing, e.g., Seastar/Glommio)** eliminates cross-core locks and achieves peak raw throughput by pinning connections and `io_uring` rings to dedicated cores—but requires careful sharding because idle cores cannot steal work from overloaded siblings.
