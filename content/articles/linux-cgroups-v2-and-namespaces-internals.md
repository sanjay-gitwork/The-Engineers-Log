---
title: "Linux cgroups v2 and Namespaces Internals"
description: "Explore Linux cgroups v2 unified hierarchies, PSI pressure metrics, memory.high throttling, and namespace isolation mechanics powering modern containers."
date: "2026-06-13"
author: "Sanjay"
category: "Systems"
subcategory: "Linux"
tags:
  - Linux
  - Containers
  - cgroups
  - Kernel
cover: "/images/linux-cgroups-v2-and-namespaces-internals.webp"
coverAlt: "Linux kernel cgroups v2 unified resource hierarchy and namespace isolation boundaries"
published: true
featured: false
readingTime: auto
---

Containers are not lightweight virtual machines—they are ordinary Linux processes constrained by two orthogonal kernel primitives: **namespaces**, which govern what a process can see, and **cgroups v2**, which govern how much hardware a process can consume. Understanding their exact kernel semantics explains why noisy neighbors still leak latency and why OOM kills happen unexpectedly.

## Namespace Isolation: Scoped Kernel Views

Every process inherits pointers to namespace structs (`nsproxy`) inside `task_struct`. Creating a new namespace via `clone(2)` or `unshare(2)` gives a process group a private slice of global kernel tables:

| Namespace | Clone Flag | Kernel Resource Isolated |
| :--- | :--- | :--- |
| **Mount** | `CLONE_NEWNS` | Filesystem mount points and rootfs (`pivot_root`) |
| **PID** | `CLONE_NEWPID` | Process ID tree (container PID 1 maps to host PID N) |
| **Network** | `CLONE_NEWNET` | Interfaces, routing tables, iptables/nftables, sockets |
| **User** | `CLONE_NEWUSER` | UID/GID mapping (rootless UID 0 inside -> unprivileged on host) |
| **IPC / UTS** | `CLONE_NEWIPC` / `CLONE_NEWUTS` | System V/POSIX message queues and hostname/domainname |

Inside a `CLONE_NEWUSER` + `CLONE_NEWPID` sandbox, UID 0 inside the container maps to an unprivileged host UID (such as `100000`) via `/proc/<pid>/uid_map`. Even if an attacker escapes application logic inside the container, kernel capability checks evaluate against the mapped host credentials.

```c {4-9,13-16} title="src/sandbox/clone_ns.c"
#define _GNU_SOURCE
#include <sched.h>
#include <unistd.h>

static int child_fn(void *arg) {
    // Runs as PID 1 in its own PID, mount, and network namespaces
    char *const argv[] = { "/bin/sh", NULL };
    return execv(argv[0], argv);
}

int spawn_isolated(char *stack_top) {
    int flags = CLONE_NEWPID | CLONE_NEWNS | CLONE_NEWNET | SIGCHLD;
    pid_t pid = clone(child_fn, stack_top, flags, NULL);
    if (pid < 0) return -1;
    return pid;
}
```

> [!WARNING]
> Namespaces do not isolate kernel ring buffers, `/sys` hardware counters uniformly, or shared kernel subsystems like page cache writeback unless paired with `cgroups v2` controllers and `seccomp-bpf` syscall filters.

## Why cgroups v2 Replaced v1's Split Hierarchies

In `cgroups v1`, each controller (`cpu`, `memory`, `blkio`) maintained an independent directory tree. A process could belong to one group for CPU and a different group for memory, making buffered I/O writeback impossible to account accurately—dirty pages written by a throttled container were flushed asynchronously by kernel threads billed to root.

`cgroups v2` enforces a **single unified hierarchy** mounted at `/sys/fs/cgroup`. Every process belongs to exactly one leaf cgroup, and internal (non-leaf) cgroups cannot hold processes directly when controllers are delegated downward ("no internal process constraint"). This guarantees consistent attribution across CPU, memory, and block I/O writeback.

### Soft Throttling with `memory.high` vs. Hard `memory.max`

Configuring only `memory.max` forces abrupt OOM kills the instant a workload spikes. `cgroups v2` introduces `memory.high` as a backpressure valve: when anonymous + page-cache usage crosses `memory.high`, the allocating thread enters synchronous direct reclaim and is throttled before hitting `memory.max`.

```bash {2-6,9-11} title="Configure unified cgroup v2 limits"
mkdir -p /sys/fs/cgroup/workload.slice/api-worker
echo "+cpu +memory +io" > /sys/fs/cgroup/workload.slice/cgroup.subtree_control

# 2 cores max over a 100ms CFS period (200000us / 100000us)
echo "200000 100000" > /sys/fs/cgroup/workload.slice/api-worker/cpu.max
# Soft throttle at 1.5 GiB, hard OOM boundary at 2.0 GiB
echo "1610612736" > /sys/fs/cgroup/workload.slice/api-worker/memory.high
echo "2147483648" > /sys/fs/cgroup/workload.slice/api-worker/memory.max

echo $$ > /sys/fs/cgroup/workload.slice/api-worker/cgroup.procs
```

## Observing Contention with Pressure Stall Information (PSI)

Classic CPU or memory utilization percentages hide queuing delays. `cgroups v2` exposes **Pressure Stall Information** (`cpu.pressure`, `memory.pressure`, `io.pressure`), reporting the exact percentage of wall-clock time tasks spent stalled waiting for a resource over 10s, 60s, and 300s windows:

- **`some`**: At least one runnable task was stalled while another task made progress.
- **`full`**: *All* non-idle tasks in the cgroup were simultaneously stalled—a direct signal of severe thrashing or I/O starvation.

> [!TIP]
> Trigger autoscaling or graceful load shedding when `memory.pressure` `some avg10` exceeds `10.00`, long before `oom_kill` events appear in `memory.events`.

### Architectural Trade-Offs in Production Runtimes

- **CPU quota (`cpu.max`) vs. shares (`cpu.weight`)**: Strict `cpu.max` quotas eliminate noisy neighbors completely but cause CFS bandwidth throttling spikes on bursty single-threaded event loops; `cpu.weight` yields better tail latency when the host has spare idle cores.
- **Swap + cgroups v2**: Pairing `cgroups v2` with fast NVMe swap (`memory.swap.max`) allows cold anonymous pages to evict cleanly under `memory.high`, whereas disabling swap turns every memory pressure spike into page-cache thrashing or an OOM kill.

Understanding these kernel boundaries pairs naturally with diagnosing user-space [memory fragmentation in jemalloc](/articles/arenas-jemalloc-and-memory-fragmentation) and tuning [work-stealing schedulers](/articles/work-stealing-schedulers-and-epoll-loops) inside containerized services.
