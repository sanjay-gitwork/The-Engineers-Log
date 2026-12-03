---
title: "Circuit Breakers, Hedging, and Load Shedding"
description: "Prevent cascading failures with adaptive concurrency limits, hedged requests, circuit breaker state machines, and priority-based load shedding."
date: "2026-08-16"
author: "Sanjay"
category: "Engineering"
subcategory: "Resilience"
tags:
  - Resilience
  - Distributed Systems
  - Microservices
  - Reliability
cover: "/images/circuit-breakers-hedging-and-load-shedding.webp"
coverAlt: "State machine diagram of circuit breaker transitions, hedged tail requests, and priority load shedding queues"
published: true
featured: false
readingTime: auto
faq:
  - question: "What is the difference between a circuit breaker and load shedding?"
    answer: "A circuit breaker protects a caller from wasting threads on a failing downstream dependency, whereas load shedding protects a service itself from collapsing when incoming traffic exceeds its own capacity."
  - question: "Can hedged requests cause a retry storm?"
    answer: "Yes, if applied blindly. Hedging must be strictly capped with a token bucket (e.g., max 10% extra traffic) and restricted to idempotent read operations."
---

When a downstream dependency slows from `15ms` to `4,000ms`, naive retries turn a localized slowdown into a fleet-wide outage. Upstream workers hold sockets open waiting for timeouts, retry queues multiply traffic by `3x`, and healthy endpoints starve for CPU and threads.

Building resilient services means pairing [safe API idempotency semantics](/articles/api-design-principles) with three runtime defense mechanisms: **circuit breakers** (stop calling broken dependencies), **hedged requests** (cut tail latency without hammering healthy nodes), and **adaptive load shedding** (drop low-priority work before queues explode).

## Circuit Breakers: Fail Fast to Recover Faster

A circuit breaker wraps outbound RPC calls in a three-state machine:

- **Closed**: Requests flow normally while tracking rolling error rates or consecutive slow responses.
- **Open**: Failure threshold tripped; calls fail locally in microseconds (`ErrCircuitOpen`) without touching the network.
- **Half-Open**: After a cooldown window, a single probe (or small percentage) is allowed through to verify recovery before closing the circuit.

```ts title="src/resilience/circuit-breaker.ts" {11-18,22-30}
type State = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  private state: State = 'CLOSED';
  private failures = 0;
  private openedAt = 0;

  constructor(
    private readonly failureThreshold = 5,
    private readonly resetTimeoutMs = 15_000,
  ) {}

  async exec<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.openedAt < this.resetTimeoutMs) {
        throw new Error('CircuitBreakerOpen');
      }
      this.state = 'HALF_OPEN';
    }

    try {
      const result = await fn();
      this.failures = 0;
      this.state = 'CLOSED';
      return result;
    } catch (err) {
      this.failures += 1;
      if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
        this.state = 'OPEN';
        this.openedAt = Date.now();
      }
      throw err;
    }
  }
}
```

> [!CAUTION]
> Do not count client `4xx` validation errors as circuit breaker failures. Tripping a breaker because a caller sent malformed JSON causes an unnecessary self-inflicted outage across all valid traffic.

## Cutting Tail Latency with Hedged Requests

Even when a service is 99% healthy, garbage collection pauses or noisy neighbors cause p99 latency spikes. **Request hedging** dispatches a duplicate request to a second replica if the first attempt hasn't responded within the p95 latency threshold (for example, `40ms`), taking whichever finishes first and cancelling the loser.

```go title="internal/net/hedge.go" {6-14,17-22}
func HedgedGet(ctx context.Context, delay time.Duration, fn func(context.Context) ([]byte, error)) ([]byte, error) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	ch := make(chan result, 2)
	go func() { b, err := fn(ctx); ch <- result{b, err} }()

	timer := time.NewTimer(delay)
	defer timer.Stop()

	select {
	case res := <-ch:
		return res.data, res.err
	case <-timer.C:
		go func() { b, err := fn(ctx); ch <- result{b, err} }()
		res := <-ch
		return res.data, res.err
	}
}
```

> [!WARNING]
> Hedging is safe **only** for idempotent, side-effect-free reads (or operations gated by idempotency tokens). Always wrap hedging in a retry budget so total hedged volume never exceeds 10% of normal RPS—otherwise hedging accelerates overload during brownouts.

## Priority-Based Load Shedding

Circuit breakers protect callers, while **load shedding** protects the server receiving traffic. Static RPS rate limits break down whenever request cost varies or database latency shifts. Instead, shed load dynamically using in-flight concurrency (Little's Law) and request priority tiers, complementing [cache stampede protections](/articles/redis-cache-stampede-and-singleflight).

| Priority Tier | Example Traffic | Action Under Overload | Response Code |
| :--- | :--- | :--- | :--- |
| `P0` Critical | Checkout, auth token refresh | Always admit up to hard ceiling | `200` / `503` last |
| `P1` Interactive | User dashboard reads | Admit if queue wait `< 50ms` | `503` + `Retry-After` |
| `P2` Best-Effort | Analytics beacons, preloading | Shed first at 70% concurrency | `429` / `503` |
| `P3` Batch / Cron | Bulk exports, backfill jobs | Shed immediately on latency rise | `503` + jittered backoff |

### Trade-offs: Dropping Early vs. Queuing

A common anti-pattern is buffering thousands of requests in an unbounded FIFO queue during a spike. By the time a queued request reaches a worker 12 seconds later, the caller has already timed out—meaning the server wastes CPU processing dead work (goodput collapses to zero). Enforce tight **LIFO queues** with short deadlines (`deadline_exceeded` propagation via `X-Request-Deadline`), shedding excess work at the edge ingress before allocating downstream database connections.

> [!TIP]
> Return `Retry-After` headers with randomized jitter when shedding `P2`/`P3` traffic, and log shed counts by priority tier so on-call engineers can distinguish intentional self-preservation from unhandled crashes.
