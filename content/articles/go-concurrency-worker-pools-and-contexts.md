---
title: "Go Concurrency: Worker Pools and Context Cancellation"
description: "Build leak-free Go worker pools using bounded buffered channels, errgroup, context timeouts, and graceful shutdown without dangling goroutines."
date: "2026-10-10"
author: "Sanjay"
category: "Programming"
subcategory: "Go"
tags:
  - Go
  - Concurrency
  - Backend
  - Architecture
cover: "/images/go-concurrency-worker-pools-and-contexts.webp"
coverAlt: "Go worker pool pipeline with context cancellation and bounded channel flow"
published: true
featured: false
readingTime: auto
---

Spawning goroutines in Go costs roughly 2 KB of initial stack memory, which tempts engineers into writing `go process(item)` inside unbounded loops. Under traffic spikes, that pattern triggers **goroutine leaks**, file-descriptor exhaustion, and cascading downstream timeouts. Production Go services pair **bounded worker pools** with strict **`context.Context` cancellation**.

## Bounded Worker Pools with `errgroup`

While raw `sync.WaitGroup` and channels work well for fire-and-forget pipelines, `golang.org/x/sync/errgroup` eliminates the boilerplate of propagating the first error and cancelling sibling workers simultaneously.

With `errgroup.WithContext` and `SetLimit(n)`, you get bounded concurrency and fail-fast cancellation in under twenty lines:

```go {9-11,15-26} title="internal/jobs/thumbnail_pool.go"
package jobs

import (
	"context"
	"golang.org/x/sync/errgroup"
)

func ProcessBatch(ctx context.Context, ids []string, maxWorkers int) error {
	g, ctx := errgroup.WithContext(ctx)
	g.SetLimit(maxWorkers)

	for _, id := range ids {
		id := id
		g.Go(func() error {
			select {
			case <-ctx.Done():
				return ctx.Err()
			default:
			}

			return renderAsset(ctx, id)
		})
	}

	return g.Wait()
}
```

> [!NOTE]
> `g.SetLimit(maxWorkers)` blocks `g.Go(...)` when `maxWorkers` goroutines are already active. That gives you automatic **admission backpressure** without maintaining a separate job queue channel unless you specifically need priority scheduling or persistent workers.

## Avoiding Goroutine Leaks on Context Cancellation

The most common Go concurrency bug occurs when a sender writes to an unbuffered channel (`ch <- result`) while the receiver has already exited due to a context timeout. That sender goroutine stays blocked in memory forever.

### Two Rules to Guarantee Leak-Free Channels

1. **Buffer result channels to match known fan-out capacity** (`make(chan Result, 1)`) whenever a worker only sends one result before exiting.
2. **Select on `<-ctx.Done()` alongside every channel send or receive** inside long-lived worker loops.

```go {4,9-16} title="internal/worker/dispatcher.go"
func dispatchJobs(ctx context.Context, jobs <-chan Job, results chan<- Result) {
	for {
		select {
		case <-ctx.Done():
			return
		case job, ok := <-jobs:
			if !ok {
				return
			}
			res := execute(ctx, job)
			select {
			case results <- res:
			case <-ctx.Done():
				return
			}
		}
	}
}
```

> [!WARNING]
> Only the **sender** should ever `close(ch)`. Closing a channel from a receiver or closing it twice panics immediately at runtime. When multiple producers share one output channel, synchronize closure behind `sync.WaitGroup` in a dedicated coordinator goroutine.

## Comparing Go Concurrency Patterns

| Pattern | Concurrency Bound | Error Propagation | Best Used For |
| :--- | :--- | :--- | :--- |
| Unbounded `go fn()` | None (dangerous under load) | Manual channel required | Never in request-driven production paths |
| `errgroup` + `SetLimit` | Fixed `N` active goroutines | First error cancels shared `ctx` | Batch fan-out, parallel RPC aggregation |
| Fixed Channel Worker Pool | `N` pre-spawned workers | Dedicated error slice / channel | Streaming queues, rate-limited pipelines |
| `singleflight.Group` | 1 execution per key | Shared across coalesced callers | Cache stampede protection |

## Graceful Shutdown in HTTP and Queue Services

When Kubernetes sends `SIGTERM`, an abrupt `os.Exit` drops in-flight database transactions and leaves partial writes behind. Wire `signal.NotifyContext` at `main()`, stop accepting new work first, and grant a bounded shutdown deadline (`context.WithTimeout`) for active workers to drain cleanly.

```go {4-8,12-19} title="cmd/worker/main.go"
func run(parent context.Context, srv *http.Server, pool *WorkerPool) error {
	ctx, stop := signal.NotifyContext(parent, syscall.SIGTERM, syscall.SIGINT)
	defer stop()

	errCh := make(chan error, 1)
	go func() {
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
		drainCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		_ = srv.Shutdown(drainCtx)
		return pool.Drain(drainCtx)
	}
}
```

Separating the incoming signal context from the `drainCtx` is essential: once `ctx` is cancelled by `SIGTERM`, passing that already-cancelled `ctx` into `srv.Shutdown` or `pool.Drain` would abort draining immediately instead of giving in-flight work 15 seconds to finish.

### Shutdown Sequence

- [x] Cancel the root signal context (`signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)`)
- [x] Call `httpServer.Shutdown(drainCtx)` to stop new connections while finishing active requests
- [x] Close the job feeder channel after producers acknowledge cancellation
- [x] Wait on `pool.Drain(drainCtx)` before closing database pools (`db.Close()`)

For a deeper cross-language look at queue sizing and admission control, read [Structured Concurrency and Backpressure Patterns](/articles/structured-concurrency-and-backpressure). When exposing pooled operations over HTTP endpoints with proper timeouts and idempotency, review [API Design Principles](/articles/api-design-principles).
