---
title: "OpenTelemetry Tracing and SLO Dashboards"
description: "Instrument services with OpenTelemetry SDKs, tail-based Collector sampling, span-metrics pipelines, and multi-window SLO burn-rate alerts."
date: "2026-09-07"
author: "Sanjay"
category: "Cloud"
subcategory: "Observability"
tags:
  - OpenTelemetry
  - Observability
  - SLO
  - Monitoring
cover: "/images/opentelemetry-tracing-and-slo-dashboards.webp"
coverAlt: "OpenTelemetry Collector pipeline feeding distributed traces and SLO burn-rate dashboards"
published: true
featured: false
readingTime: auto
---

Collecting 100% of distributed traces across a high-throughput microservices mesh quickly turns observability bills higher than compute bills, yet naive 1% head-based sampling drops 99% of the rare 5xx errors and P99 latency outliers you actually need to debug incidents. Production observability pairs **standardized OpenTelemetry (OTel) instrumentation**, **Collector tail-based sampling**, and **multi-window SLO burn-rate alerting** so teams catch user-facing degradation before static threshold alerts ever fire.

## Instrumenting Context Propagation and Semantic Attributes

Distributed tracing breaks the moment a service spawns an async job or calls an upstream API without propagating W3C `traceparent` headers. Standardize on OpenTelemetry semantic conventions (`service.name`, `http.route`, `db.system`) and avoid high-cardinality values like raw user IDs or full URLs with query strings inside metric labels or span names.

```ts {4-10,16-24} title="src/telemetry/tracing.ts"
import { trace, SpanStatusCode } from "@opentelemetry/api";

const tracer = trace.getTracer("checkout-service", "1.4.0");

export async function authorizePayment(
  orderId: string,
  paymentMethod: "card" | "ach",
  amountCents: number,
) {
  return tracer.startActiveSpan("payment.authorize", async (span) => {
    span.setAttributes({
      "app.payment.method": paymentMethod,
      "app.order.id": orderId,
      "app.payment.amount_cents": amountCents,
    });

    try {
      const result = await gatewayClient.charge(orderId, amountCents);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: "gateway_failure" });
      throw err;
    } finally {
      span.end();
    }
  });
}
```

> [!WARNING]
> Never place unbounded identifiers (`app.order.id`, UUIDs, IP addresses) into Prometheus metric labels via span-to-metrics processors. Keep high-cardinality IDs strictly on trace spans and structured logs, and aggregate metrics exclusively by bounded dimensions like `service.name`, `http.route`, and `http.response.status_code`.

## Tail-Based Sampling and SpanMetrics in the Collector

Rather than letting SDKs discard traces blindly at request ingress, route spans through a gateway tier of **OpenTelemetry Collectors** using trace-ID-aware load balancing:

1. **Derive RED metrics before sampling**: Run the `spanmetrics` connector on 100% of incoming spans inside the Collector so request rate, error rate, and latency histograms remain exact even when traces are sampled down.
2. **Apply tail-based sampling policies**: Keep **100% of error traces**, **100% of slow traces** (`latency > 750ms`), and **2–5% baseline** of healthy fast requests for comparative profiling.

```yaml {5-13,18-24} title="deploy/otel/collector-gateway.yaml"
connectors:
  spanmetrics:
    histogram:
      explicit:
        buckets: [10ms, 25ms, 50ms, 100ms, 250ms, 500ms, 1s, 2.5s, 5s]
    dimensions:
      - name: http.route
      - name: http.response.status_code

processors:
  tail_sampling:
    decision_wait: 10s
    num_traces: 100000
    policies:
      - name: keep-errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: keep-slow-requests
        type: latency
        latency: { threshold_ms: 750 }
      - name: baseline-probabilistic
        type: probabilistic
        probabilistic: { sampling_percentage: 3 }
```

### Sampling Architecture Trade-Offs

| Strategy | Trace Cost | Error Capture Rate | Memory / Infra Overhead | Operational Complexity |
| :--- | :--- | :--- | :--- | :--- |
| 100% Full Retention | Very high | 100% | Low | Low |
| Head-based 5% | Very low | 5% (misses rare bugs) | Minimal | Very low |
| Tail-based Collector | Low–Medium | 100% errors & slow tails | High Collector RAM + LB by TraceID | Medium–High |

## Designing Multi-Window SLO Burn-Rate Alerts

Static alerts like `CPU > 80%` or `5xx > 10/min` cause pager fatigue during harmless batch spikes while missing slow 0.4% error leaks that silently drain an entire monthly error budget. Define **Service Level Indicators (SLIs)** from your exact `spanmetrics` counters—for example, availability (`non-5xx / total`) and latency (`requests <= 300ms / total`) against a **99.9% 30-day SLO** (43.2 minutes of error budget).

Alert on **error budget burn rate** across paired short and long windows:

- **Page immediately (14.4x burn rate)**: Fires when *both* the 1-hour and 5-minute windows burn >2% of the 30-day budget—catching severe outages within minutes without flapping on 30-second blips.
- **Create ticket / Slack alert (3x burn rate)**: Fires when both the 6-hour and 30-minute windows indicate steady degradation that needs engineering investigation during business hours.

> [!TIP]
> Exclude known client errors (`400`, `401`, `404`, `429`) from your server availability SLI numerator so a noisy bot scraping nonexistent URLs does not falsely page your on-call engineer.

## Linking Traces, Metrics, and Deployments

Add `deployment.environment` and `service.version` (Git SHA) as OTel resource attributes at startup, and annotate SLO dashboards with rollout markers from [Kubernetes deployments](/articles/kubernetes-pod-disruption-and-autoscaling) or [Envoy canary traffic splits](/articles/envoy-ingress-mtls-and-traffic-splitting). When an error-budget burn alert fires, engineers should jump from the exact burn-rate spike to an exemplar trace ID in two clicks.

> [!NOTE]
> Tail-based sampling requires buffering all spans of a trace for `decision_wait` (e.g., 10 seconds) on the same Collector instance. Deploy a two-tier topology: lightweight DaemonSet agent Collectors on every node forwarding via `loadbalancing` exporter (hashed by `traceID`) to stateful gateway Collectors.
