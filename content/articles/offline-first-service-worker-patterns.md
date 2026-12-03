---
title: "Offline-First Service Worker Caching Patterns"
description: "Design reliable offline web applications with stale-while-revalidate caching, IndexedDB mutation queues, Background Sync, and safe worker updates."
date: "2026-10-16"
author: "Sanjay"
category: "Web"
subcategory: "PWA"
tags:
  - PWA
  - ServiceWorker
  - Offline
  - Caching
cover: "/images/offline-first-service-worker-patterns.webp"
coverAlt: "Service worker request interception and IndexedDB sync queue architecture"
published: true
featured: false
readingTime: auto
---

Treating offline support as a fallback "You are offline" banner leaves field workers, commuters, and flaky-network users staring at broken mutations. True **offline-first architecture** turns the Service Worker into a programmable local reverse proxy paired with durable `IndexedDB` persistence.

## Matching Caching Strategies to Resource Lifecycles

Using a single caching strategy across an entire application either serves stale HTML forever or breaks offline reads. Assign policies strictly by asset mutability and freshness requirements.

| Resource Type | Recommended Strategy | Rationale | Failure Mode if Misconfigured |
| :--- | :--- | :--- | :--- |
| Hashed JS/CSS (`/assets/app.a8f2.js`) | Cache-First | Filename changes on content hash change | None when content-hashed; breaks updates if unhashed |
| Editorial HTML / App Shell | Network-First (short timeout) | Ensures fresh security headers and deploy parity | Cache-First traps users on outdated JS chunk references |
| User Avatars / Read Feeds | Stale-While-Revalidate | Instant paint from cache while updating in background | Unbounded cache growth without LRU eviction |
| Auth Tokens / Checkout APIs | Network-Only | Must reflect real-time server authorization | Caching 401/200 PII leaks across user sessions |

### Implementing Stale-While-Revalidate with Bounded Cleanup

When writing a custom fetch handler (or configuring Workbox), always inspect `response.ok` and `response.type` before writing to Cache Storage—caching opaque errors or `502 Bad Gateway` pages poisons offline reads.

```ts {1,7-17,22-26} title="public/sw.ts"
const DATA_CACHE = "api-read-v3";

self.addEventListener("fetch", (event: FetchEvent) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || !url.pathname.startsWith("/api/articles")) {
    return;
  }

  event.respondWith(
    caches.open(DATA_CACHE).then(async (cache) => {
      const cached = await cache.match(event.request);

      const networkPromise = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            void cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(() => cached ?? Response.error());

      return cached ?? networkPromise;
    })
  );
});
```

> [!WARNING]
> Never cache `POST`, `PUT`, or `DELETE` requests inside the HTTP Cache API (`CacheStorage` only keys GET requests and throws on non-GET inserts). Offline writes require serializing the mutation intent into **IndexedDB**.

## Durable Offline Mutations with IndexedDB and Background Sync

When a user submits a comment or updates a field report offline, persist a structured **outbox record** (including an idempotency key!) in `IndexedDB`, then register a Background Sync tag so the browser replays the queue once connectivity returns—even if the tab was closed.

```ts {1-6,12-23} title="src/lib/offline/outbox.ts"
export interface OutboxMutation {
  id: string; // UUID used as Idempotency-Key header
  endpoint: string;
  method: "POST" | "PATCH";
  payload: unknown;
  createdAt: number;
}

export async function enqueueMutation(
  db: IDBDatabase,
  mutation: OutboxMutation
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("outbox", "readwrite");
    tx.objectStore("outbox").put(mutation);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  if ("serviceWorker" in navigator && "SyncManager" in window) {
    const registration = await navigator.serviceWorker.ready;
    await registration.sync.register("flush-outbox");
  }
}
```

### Handling Sync Replay and Conflicts

1. **Send an `Idempotency-Key` header**: Mobile networks frequently drop TCP acknowledgments after the server commits a write, triggering duplicate Background Sync retries.
2. **Respect browser support differences**: Chromium supports `SyncManager`, whereas Safari and Firefox do not. Always attach an `online` window event listener and flush the outbox on app startup as a cross-browser fallback.
3. **Define conflict rules up front**: Decide whether edits use Last-Write-Wins timestamps, server rejection (`409 Conflict` surfaced in UI), or CRDT merges.

> [!TIP]
> Request persistent storage via `navigator.storage.persist()` for mission-critical offline apps. Without persistence permission, browsers may evict Cache Storage and IndexedDB under device storage pressure.

## Safe Service Worker Updates Without Chunk Mismatches

The most notorious Service Worker outage happens when `skipWaiting()` activates a new worker mid-session while open tabs still reference old lazy-loaded JS chunks that the new `activate` handler just deleted.

### Safer Update Lifecycle

- **Avoid blind `skipWaiting()` on install**: Let the new worker enter the `waiting` state and display an unobtrusive *"Update available — Reload"* banner that posts `{ type: "SKIP_WAITING" }` when the user confirms.
- **Keep one previous cache generation**: Only prune caches older than `N - 1` during `activate` if tabs might still request older hashed chunks, or reload open clients on `controllerchange`.

For coordinating optimistic client UI state with background outbox queues, review [Client State Management Architectural Trade-offs](/articles/client-state-management-tradeoffs). For broader delivery topology considerations, see [Understanding Modern Web Architecture](/articles/modern-web-architecture).

## Production Readiness Checklist

- [x] Separate immutable hashed asset caches from mutable API and HTML caches
- [x] Attach UUID idempotency keys to every queued offline mutation
- [x] Implement both `Background Sync` and an `online` startup flush fallback
- [x] Prompt users cleanly before activating breaking Service Worker updates
