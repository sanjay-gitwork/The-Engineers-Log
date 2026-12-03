---
title: "Envoy Ingress, mTLS, and Traffic Splitting"
description: "Configure Envoy ingress gateways with strict mTLS certificate rotation, weighted canary routing, outlier detection, and circuit breaking."
date: "2026-09-01"
author: "Sanjay"
category: "Cloud"
subcategory: "Networking"
tags:
  - Envoy
  - Networking
  - mTLS
  - Service Mesh
cover: "/images/envoy-ingress-mtls-and-traffic-splitting.webp"
coverAlt: "Envoy proxy ingress gateway managing strict mTLS, weighted canary splits, and circuit breaking"
published: true
featured: false
readingTime: auto
---

Modern ingress gateways do far more than terminate TLS and forward HTTP packets. Using **Envoy** (directly or via Kubernetes Gateway API / Istio / Cilium), platform teams standardize zero-trust **mutual TLS (mTLS)** authentication, progressive **weighted canary routing**, and **upstream circuit breaking** in one consistent L7 data plane—eliminating duplicated retry and timeout logic across polyglot backend services.

## Enforcing Strict mTLS with Automated SDS Rotation

Static certificate mounts require pod restarts whenever certificates renew—a fragile pattern that leads to expired cert outages. Envoy's **Secret Discovery Service (SDS)** streams short-lived X.509 certificates (often 24-hour TTLs minted by SPIRE or cert-manager) into memory without dropping active connections.

When migrating an existing cluster to mTLS, roll out in two phases:

1. **Permissive mode**: Configure the Envoy listener filter chain to accept both plaintext and mTLS traffic while emitting telemetry showing which callers still lack valid client certificates.
2. **Strict mode**: Once plaintext metrics drop to zero, reject unauthenticated connections and enforce SPIFFE SAN matching (`spiffe://prod.acme.internal/ns/payments/sa/checkout`).

> [!WARNING]
> Terminating mTLS without validating the **Subject Alternative Name (SAN)** allows any workload holding a valid certificate from the shared CA—even a compromised low-privilege cron job—to impersonate trusted callers. Always enforce `match_typed_subject_alt_names` per upstream route or authorization policy.

## Weighted Canary Traffic Splitting

Progressive delivery shifts risk from an all-or-nothing deployment to a measured rollout. With Envoy weighted clusters, send 95% of production traffic to `v1` and 5% (or header-pinned `x-canary: true` internal QA requests) to `v2`, promoting weights only after verifying error budgets.

```yaml {6-11,13-22} title="deploy/envoy/canary-route-config.yaml"
routes:
  - match:
      prefix: "/v1/orders"
    route:
      timeout: 3s
      retry_policy:
        retry_on: "connect-failure,refused-stream,reset"
        num_retries: 2
        per_try_timeout: 1s
        retry_host_predicate:
          - name: envoy.retry_host_predicates.previous_hosts
      weighted_clusters:
        clusters:
          - name: orders_v1
            weight: 95
          - name: orders_v2
            weight: 5
            request_headers_to_add:
              - header:
                  key: "x-release-track"
                  value: "canary"
```

Notice `retry_on` intentionally omits blind `5xx` retries on non-idempotent routes. Retrying `POST` timeouts unconditionally can trigger cascading retry storms across degraded backends; restrict automatic retries to safe transport failures (`connect-failure`, `refused-stream`) or idempotent `GET`/`HEAD` requests.

## Outlier Detection and Circuit Breaking

When a single backend pod enters a GC death spiral or loses database connectivity, keeping it in the load-balancing pool bleeds 5xx responses to users until health probes eventually fail. Envoy combines two complementary protections:

- **Circuit breakers (`thresholds`)**: Cap `max_connections`, `max_pending_requests`, and `max_retries` at the cluster level so a slow downstream dependency fails fast locally instead of exhausting Envoy worker threads.
- **Passive outlier detection**: Automatically ejects an individual endpoint from the rotation for `base_ejection_time` if it returns consecutive 5xx responses, healing traffic in milliseconds rather than waiting 30 seconds for kubelet readiness probes.

```yaml {3-9,11-16} title="deploy/envoy/cluster-resilience.yaml"
circuit_breakers:
  thresholds:
    - priority: DEFAULT
      max_connections: 1024
      max_pending_requests: 512
      max_requests: 2048
      max_retries: 3

outlier_detection:
  consecutive_5xx: 5
  interval: 10s
  base_ejection_time: 30s
  max_ejection_percent: 35
  enforcing_consecutive_5xx: 100
```

Setting `max_ejection_percent: 35` acts as a vital panic stop: if a systemic database outage causes *all* pods to return 500s, Envoy refuses to eject the entire fleet at once.

| Policy Layer | Failure Mode Handled | Key Tuning Parameter | Common Misconfiguration |
| :--- | :--- | :--- | :--- |
| SDS mTLS + SAN check | Rogue lateral movement | `match_typed_subject_alt_names` | Validating CA only without SAN check |
| Weighted Canary | Bad release regression | `weighted_clusters` + `x-release-track` | Missing sticky session / version skew |
| Circuit Breaker | Downstream thread exhaustion | `max_pending_requests`, `max_retries` | Default `1024` too low for bursty gRPC |
| Outlier Detection | Poisoned / degraded single pod | `consecutive_5xx`, `max_ejection_percent` | Setting `max_ejection_percent: 100` |

> [!TIP]
> Always set explicit route timeouts (`timeout: 3s`) shorter than upstream client deadlines, and propagate `x-request-id` plus W3C trace headers directly into your [OpenTelemetry SLO dashboards](/articles/opentelemetry-tracing-and-slo-dashboards) so canary regressions surface immediately per cluster weight.

## Operationalizing Envoy in Kubernetes

Manage Envoy routes declaratively through [Terraform-provisioned infrastructure](/articles/terraform-state-modules-and-drift-detection) and Kubernetes `HTTPRoute` / `EnvoyFilter` CRDs rather than hand-editing bootstrap YAML. Keep `drain_time` aligned with your Kubernetes `preStop` sleep so ingress proxies stop routing to terminating pods cleanly during cluster autoscaling.

> [!NOTE]
> Enable Envoy's `/stats/prometheus` endpoint with careful metric regex inclusion (`inclusion_list`)—exposing every per-cluster histogram bucket unboundedly across hundreds of microservices can rapidly overload Prometheus cardinality.
