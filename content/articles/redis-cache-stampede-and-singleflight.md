---
title: "Preventing Redis Cache Stampedes with Singleflight"
description: "Protect origin databases from thundering herds using Redis probabilistic early expiration, in-process singleflight deduplication, and stale-while-revalidate."
date: "2026-08-22"
author: "Sanjay"
category: "Engineering"
subcategory: "Caching"
tags:
  - Redis
  - Caching
  - Performance
  - Concurrency
cover: "/images/redis-cache-stampede-and-singleflight.webp"
coverAlt: "Diagram showing singleflight request coalescing and probabilistic early cache recomputation in Redis"
published: true
featured: false
readingTime: auto
faq:
  - question: "What is a cache stampede or thundering herd?"
    answer: "When a hot cache key expires, hundreds of concurrent requests simultaneously see a cache miss and hit the origin database at once, often causing cascading latency spikes or outages."
  - question: "When is singleflight alone not enough?"
    answer: "Singleflight coalesces concurrent misses inside a single application process. Across 50 pods, up to 50 origin queries can still fire simultaneously unless paired with early expiration or distributed locking."
---

A cache hit ratio of 99.8% can hide a catastrophic failure mode. When a single hot key—such as a homepage feature flag payload, pricing matrix, or viral creator profile—expires at `T+0`, every concurrent worker experiences a miss simultaneously and rushes the origin database with identical expensive queries.

Under high concurrency, that **cache stampede** saturates database connection pools faster than [circuit breakers and load shedding](/articles/circuit-breakers-hedging-and-load-shedding) can trip. Eliminating stampedes requires combining three complementary defenses: in-process **singleflight**, **probabilistic early expiration (XFetch)**, and **stale-while-revalidate** wrappers.

## Layer 1: Coalesce Concurrent Misses with Singleflight

Singleflight ensures that if 200 incoming HTTP requests inside one Node.js or Go instance ask for the same uncached key concurrently, only **one** origin fetch runs. The other 199 callers await the exact same in-flight promise.

```ts title="src/cache/singleflight.ts" {4-12,15-19}
export class SingleflightGroup {
  private readonly inFlight = new Map<string, Promise<unknown>>();

  async do<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }
}
```

> [!CAUTION]
> Never mutate the resolved object returned from `SingleflightGroup.do` in request handlers, because all coalesced callers share the same in-memory reference during that tick. Clone or freeze shared read models when callers transform them.

## Layer 2: Probabilistic Early Expiration (XFetch)

Singleflight shrinks `N` concurrent misses per pod down to `1`, but across a 40-pod Kubernetes deployment, 40 simultaneous origin queries still hit your database at TTL expiration. Distributed Redis `SET NX` locks introduce lock timeouts and failure-delay edge cases.

A cleaner alternative is **probabilistic early expiration** (the XFetch algorithm): store each cached value alongside its recomputation duration (`delta`) and logical expiry timestamp. As a key approaches expiration, requests have an exponentially increasing probability of recomputing the value *before* it actually expires—so one lucky worker refreshes Redis while everyone else still gets instant cache hits.

```ts title="src/cache/xfetch.ts" {13-16,22-26}
interface CacheEnvelope<T> {
  value: T;
  deltaMs: number;
  expiresAtMs: number;
}

export async function getWithXFetch<T>(
  redis: RedisClient,
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  beta = 1.0,
): Promise<T> {
  const raw = await redis.get(key);
  const now = Date.now();

  if (raw) {
    const entry = JSON.parse(raw) as CacheEnvelope<T>;
    const remainingMs = entry.expiresAtMs - now;
    // Trigger background refresh probabilistically before hard TTL
    const shouldRefreshEarly =
      remainingMs <= 0 ||
      -entry.deltaMs * beta * Math.log(Math.random()) >= remainingMs;

    if (!shouldRefreshEarly) {
      return entry.value;
    }
  }

  const start = Date.now();
  const value = await loader();
  const envelope: CacheEnvelope<T> = {
    value,
    deltaMs: Math.max(1, Date.now() - start),
    expiresAtMs: Date.now() + ttlMs,
  };
  await redis.set(key, JSON.stringify(envelope), 'PX', ttlMs + 60_000);
  return value;
}
```

Notice line 29: the physical Redis `PX` TTL is padded by `60_000ms` beyond the logical `expiresAtMs`. That grace window allows stale-while-revalidate fallback even if the logical TTL elapsed during a brief traffic lull.

## Comparing Stampede Mitigation Strategies

| Strategy | Origin Calls on Expiry | Extra Latency on Miss | Failure Mode | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| Plain TTL + Jitter | `Pods * Concurrency` | Full DB query | Stampede on hot keys | Low-traffic keys |
| In-Process Singleflight | `1` per pod | Full DB query | Doesn't coordinate across pods | Always use as baseline |
| Distributed Lock (`SET NX`) | `1` globally | Waiters spin or sleep | Lock holder crash stalls waiters | Expensive 5s+ reports |
| XFetch + Singleflight | `1` globally (typical) | `0ms` for non-refreshers | Minor early compute overhead | High-QPS read-heavy keys |

## Layer 3: Stale-While-Revalidate and Negative Caching

Two operational details round out production-grade caching in [scalable distributed systems](/articles/building-scalable-applications):

- **Serve stale on background refresh**: When `remainingMs <= 0` inside the `60s` physical grace window, return the stale payload immediately to the user and trigger `singleflight.do` asynchronously (with a `waitUntil` or detached promise bound by a timeout).
- **Cache negative results briefly**: If an attacker or buggy client requests nonexistent IDs (`GET /users/unknown_999`), cache a sentinel `__NOT_FOUND__` value for `15–30s` to block cache-penetration attacks from hitting PostgreSQL.

> [!TIP]
> Tune `beta` in XFetch between `0.5` and `1.5` based on request rate. High-QPS keys (>500 RPS) work well with `beta = 0.5` because frequent arrivals ensure an early refresh triggers reliably without wasting CPU.
