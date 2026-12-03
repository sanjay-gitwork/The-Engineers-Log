---
title: "API Design Principles for Resilient Platforms"
description: "Practical guidelines for HTTP resource modeling, idempotency keys, cursor pagination, structured errors, and backward compatibility."
date: "2026-11-12"
updated: "2026-11-29"
author: "Sanjay"
category: "Engineering"
subcategory: "APIs"
tags:
  - API Design
  - Architecture
  - Distributed Systems
  - HTTP
cover: "/images/api-design.webp"
coverAlt: "API Design Principles editorial cover"
published: true
featured: false
readingTime: auto
faq:
  - question: "Why choose cursor pagination over offset pagination?"
    answer: "Cursor pagination stays fast on large tables and prevents duplicate or skipped items when rows are inserted or deleted between page requests."
  - question: "Which HTTP endpoints should require an Idempotency-Key?"
    answer: "Any non-idempotent mutation—especially POST requests creating orders, payments, or webhook deliveries—should support client-provided idempotency keys."
---

Great APIs feel predictable before a developer ever reads the second page of documentation. Consistency across naming, pagination, error payloads, and idempotency guarantees reduces integration bugs across every consuming team.

## Use Cursor Pagination for Mutable Collections

Offset pagination (`?page=4&limit=20`) breaks down when items are inserted or deleted between requests, causing duplicate or skipped records—and degrades linearly (`OFFSET 100000`) in SQL databases.

```json title="GET /v1/articles?limit=20&cursor=eyJpZCI6MTA0fQ" {5-8}
{
  "data": [
    { "id": "art_105", "title": "API Design Principles" }
  ],
  "pagination": {
    "nextCursor": "eyJpZCI6MTI0fQ",
    "hasMore": true
  }
}
```

## Protect Mutations with Idempotency Keys

> [!CAUTION]
> Accepting retries on non-idempotent `POST` endpoints without an `Idempotency-Key` guard can cause duplicate payments, double-created records, and race conditions under mobile network drops.

Networks fail unpredictably after a client sends a `POST` request but before it receives the response. Support an `Idempotency-Key` header on state-mutating endpoints so safe retries never trigger duplicate side effects.

```ts {4-9} title="src/lib/http/idempotency.ts"
export async function handleIdempotentPost<T>(
  key: string,
  cache: Map<string, T>,
  execute: () => Promise<T>,
): Promise<T> {
  const existing = cache.get(key);
  if (existing) {
    return existing;
  }

  const result = await execute();
  cache.set(key, result);
  return result;
}
```

## Standardize Error Payloads (RFC 9457)

Every `4xx` and `5xx` response should return a predictable machine-readable problem object rather than ad-hoc strings.

| Field | Purpose | Example |
| :--- | :--- | :--- |
| `type` | Stable URI identifying the error class | `https://api.example.dev/errors/rate-limited` |
| `title` | Human-readable summary | `Too Many Requests` |
| `status` | HTTP status code | `429` |
| `detail` | Actionable context for this occurrence | `Retry after 12 seconds.` |
| `instance` | Traceable request identifier | `/requests/req_01J9X` |

## Versioning Without Breaking Clients

1. **Additive changes are non-breaking**: New optional response fields and new optional query parameters should never require a version bump.
2. **Explicit deprecation headers**: Emit `Deprecation` and `Sunset` HTTP headers months before removing legacy endpoints.
3. **Strict contract tests**: Validate OpenAPI or Zod contracts in CI on every pull request—see [Contract Testing and Ephemeral Environments](/articles/contract-testing-and-ephemeral-environments) for consumer-driven verification patterns.
