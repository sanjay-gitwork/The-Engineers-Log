---
title: "Serverless Cold Starts and Connection Reuse"
description: "Eliminate Lambda and Edge function cold-start spikes using lean bundles, provisioned concurrency, RDS Proxy, and HTTP keep-alive reuse."
date: "2026-09-04"
author: "Sanjay"
category: "Cloud"
subcategory: "Serverless"
tags:
  - Serverless
  - AWS Lambda
  - PostgreSQL
  - Performance
cover: "/images/serverless-cold-starts-and-connection-reuse.webp"
coverAlt: "Serverless execution lifecycle showing init phase optimization and pooled database connections"
published: true
featured: false
readingTime: auto
---

Serverless functions shift capacity management to the cloud provider, but they expose two sharp architectural cliffs under real traffic: **cold-start initialization latency** and **database connection exhaustion**. When a sudden burst triggers 400 concurrent AWS Lambda invocations, each cold container runs module initialization from scratch and opens its own TCP/TLS connection—capable of slamming a relational database past `max_connections` in under two seconds.

## Anatomy of a Cold Start: Bundle Size Dominates

A cold start consists of microVM scheduling, runtime boot, and your code's **init phase** (everything outside the handler function). While platform hypervisor boot is largely fixed (~50–120 ms), bloated Node.js or Python dependency trees routinely add **800–2,500 ms** of synchronous module parsing before the first line of handler code runs.

Shrink init latency through three concrete steps:

1. **Bundle and tree-shake with `esbuild`**: Compile TypeScript into a single minified ESM bundle (often 400 KB instead of 45 MB of `node_modules`) and exclude AWS SDK v3 clients already present—or bundle only the exact sub-clients (`@aws-sdk/client-sqs`) you import.
2. **Lazy-load heavy optional libraries**: Defer PDF generators, image encoders, or rare admin SDKs inside the specific branch that needs them instead of top-level `import`.
3. **Right-size memory (which scales vCPU)**: On AWS Lambda, CPU scales linearly with configured RAM up to 1,769 MB (1 full vCPU). Bumping a function from 256 MB to 1,024 MB often cuts cold start and total duration enough to make per-invocation cost *cheaper*.

> [!WARNING]
> Avoid placing Lambda functions inside a VPC unless they must reach private subnet resources like RDS or ElastiCache. While Hyperplane ENIs eliminated old 10-second VPC attachment penalties, private functions still require NAT Gateways (costing $32+/month per AZ plus data fees) or VPC Endpoints for outbound AWS API calls.

## Reusing Connections Across Warm Invocations

Serverless execution environments freeze between invocations and thaw when reused. Initialize HTTP agents and database pools **outside the handler** in module scope so warm invocations skip TCP/TLS handshakes, while bounding pool sizes strictly to `max: 1` per container.

```ts {3-9,13-22} title="src/handlers/orders.ts"
import { Pool } from "pg";

// Initialized once per execution environment (outside handler)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // Points to RDS Proxy / PgBouncer
  max: 1,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 3_000,
  ssl: { rejectUnauthorized: true },
});

export async function handler(event: { orderId: string }) {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      "SELECT id, status, total_cents FROM orders WHERE id = $1",
      [event.orderId],
    );
    return { statusCode: 200, body: JSON.stringify(rows[0] ?? null) };
  } finally {
    client.release();
  }
}
```

### Why Direct PostgreSQL Connections Fail at Scale

Each direct PostgreSQL backend process consumes roughly 5–10 MB of RAM and significant context-switching overhead. If 600 concurrent serverless workers each hold a pool of 5 connections, your database faces 3,000 active sockets and quickly rejects new checkouts with `FATAL: remaining connection slots are reserved`.

Always interpose a connection pooler—**AWS RDS Proxy**, **PgBouncer** in transaction-pooling mode, or an HTTP-based serverless driver—between ephemeral compute and relational databases.

| Mitigation Technique | Cold Start Reduction | DB Connection Protection | Monthly Cost Profile | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| `esbuild` tree-shaking + ESM | 40–70% | None | Free | Every Node/TS serverless function |
| RDS Proxy / PgBouncer | Slight (faster auth) | High (multiplexes 1000s -> 10s) | Low–Medium ($15+/vCPU) | Bursting Lambdas hitting Postgres/MySQL |
| Provisioned Concurrency | Eliminates on baseline | Needs pooler under bursts | High (paid 24/7 idle slots) | Strict <150ms P99 user-facing APIs |
| Lambda SnapStart (Java/Python) | Up to 80–90% | Requires checkpoint-aware hooks | Low | JVM / heavy ML runtime init |

> [!TIP]
> On Node.js 20+, `undici` global `fetch` reuses keep-alive connections automatically, whereas custom `https.Agent` instances should explicitly enable `keepAlive: true` to shave 40–100 ms off downstream REST and LLM API calls.

## When Serverless Is the Wrong Primitive

Provisioned Concurrency works well for predictable daytime traffic curves, yet paying 24/7 for warm serverless slots often costs **more** than running two lean containers behind an autoscaled [Kubernetes deployment](/articles/kubernetes-pod-disruption-and-autoscaling) or [Envoy ingress gateway](/articles/envoy-ingress-mtls-and-traffic-splitting).

- **Choose Serverless** for spiky, event-driven workloads (webhooks, S3 triggers, cron pipelines, sporadic admin endpoints) that sit idle most of the day.
- **Choose Containers** when sustained baseline RPS keeps dozens of workers busy continuously, or when long-lived streaming connections and local in-memory caches dominate latency.

> [!NOTE]
> If you use PgBouncer in `transaction` pooling mode, disable prepared statements (`prepare: false` in `postgres.js` or protocol-level unnamed statements) because session-scoped prepared plans fail when consecutive transactions multiplex across different backend connections.
