---
title: "Kubernetes Pod Disruption and Autoscaling"
description: "Configure PodDisruptionBudgets, topology spread constraints, HPA stabilization windows, and Karpenter consolidation without dropping traffic."
date: "2026-09-13"
author: "Sanjay"
category: "Cloud"
subcategory: "Kubernetes"
tags:
  - Kubernetes
  - Autoscaling
  - Reliability
  - Infrastructure
cover: "/images/kubernetes-pod-disruption-and-autoscaling.webp"
coverAlt: "Kubernetes autoscaling, PodDisruptionBudgets, and multi-zone topology spread architecture"
published: true
featured: false
readingTime: auto
---

Autoscaling in Kubernetes fails most often during the overlap between two simultaneous events: a cluster node drain and a sudden traffic surge. When HorizontalPodAutoscaler (HPA) reacts too aggressively, cluster autoscalers provision nodes that sit idle minutes later—and when Karpenter or Cluster Autoscaler consolidates nodes without strict disruption guards, rolling restarts can drop in-flight requests. Resilient capacity engineering coordinates **PodDisruptionBudgets (PDBs)**, **graceful shutdown hooks**, **topology spread constraints**, and **damped HPA scaling policies**.

## Prevent Simultaneous Evictions with PDBs and Topology Spread

A `PodDisruptionBudget` protects workloads during *voluntary* disruptions (node upgrades, spot reclamation warnings, consolidation). Never set `minAvailable: 100%` or `maxUnavailable: 0` on production deployments—doing so permanently blocks `kubectl drain` and stalls security patching across the cluster.

```yaml {5-9,22-28} title="k8s/checkout-api/pdb-and-deployment.yaml"
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout-api-pdb
spec:
  minAvailable: "75%"
  selector:
    matchLabels:
      app: checkout-api
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-api
spec:
  replicas: 6
  template:
    spec:
      terminationGracePeriodSeconds: 45
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule
          labelSelector:
            matchLabels:
              app: checkout-api
      containers:
        - name: api
          lifecycle:
            preStop:
              exec:
                command: ["/bin/sh", "-c", "sleep 5"]
```

Notice the `preStop` sleep combined with `terminationGracePeriodSeconds: 45`. Because Kubernetes removes a terminating pod's IP from `EndpointSlice` asynchronously while sending `SIGTERM` to PID 1, a 5-second `preStop` delay lets Envoy or kube-proxy drain routing tables before the application stops accepting new TCP connections.

> [!WARNING]
> Always containerize applications cleanly with a non-root PID 1 that handles `SIGTERM` directly rather than wrapping startup in a shell script that swallows signals—follow the hardening patterns in [Docker and containerization for production services](/articles/docker-and-containerization-guide).

## Tune HPA Stabilization Windows Against Flapping

Default HPA behavior allows immediate scale-up and a fixed 300-second scale-down stabilization window, yet CPU-only targets still thrash under bursty webhook workloads or GC pauses. Use `autoscaling/v2` `behavior` rules to scale out quickly on genuine saturation while stepping down conservatively.

```yaml {11-18,20-26} title="k8s/checkout-api/hpa.yaml"
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout-api-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: checkout-api
  minReplicas: 6
  maxReplicas: 48
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 15
      policies:
        - type: Percent
          value: 50
          periodSeconds: 30
    scaleDown:
      stabilizationWindowSeconds: 600
      policies:
        - type: Pods
          value: 2
          periodSeconds: 60
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 65
```

### Selecting the Right Autoscaling Signal

CPU utilization works well for stateless JSON APIs, but fails for I/O-bound gateways or LLM streaming workers that wait on upstream sockets while consuming minimal CPU.

| Workload Profile | Primary HPA / KEDA Signal | Typical Target | Key Pitfall |
| :--- | :--- | :--- | :--- |
| CPU-bound microservice | `Resource` CPU utilization | 60–70% of `requests` | Missing `requests.cpu` breaks percentage math |
| Async queue consumer | Queue depth / consumer lag (KEDA) | 50–200 msgs per pod | Scaling to zero without `minReplicaCount` cold lag |
| HTTP ingress / gRPC proxy | Active concurrent requests (Prometheus) | 40–60 RPS per pod | High variance if request cost spans 10ms–5s |
| GPU inference worker | KV cache utilization & queue wait | < 75% KV blocks | Slow container pull times (>90s) |

> [!TIP]
> Set `resources.requests.cpu` accurately based on steady-state P95 load, and consider omitting `limits.cpu` (or setting generous burst headroom) on latency-sensitive services to avoid CFS bandwidth throttling during request spikes.

## Coordinating HPA with Node Consolidation

When using Karpenter or Cluster Autoscaler, node provisioning takes 45–90 seconds while pod startup takes 5–20 seconds. Reserve **headroom buffer pods** (low-priority pause pods preempted immediately by real workloads) for tier-0 services that cannot tolerate 90-second node boot times during sudden traffic doubles.

1. **Tag critical pods**: Set `karpenter.sh/do-not-disrupt: "true"` only on stateful jobs or long-lived WebSocket brokers that cannot checkpoint mid-session.
2. **Enforce disruption budgets on NodePools**: Cap Karpenter `disruption.budgets` (e.g., `nodes: "10%"`) so node AMI rotations never overwhelm your control plane or upstream connection pools.
3. **Verify shutdown under load**: Pair load tests with chaos node drains while watching P99 error budgets in your [OpenTelemetry SLO dashboards](/articles/opentelemetry-tracing-and-slo-dashboards).

> [!NOTE]
> Never combine VerticalPodAutoscaler (VPA) in `Auto` mode with an HPA scaling on the same `cpu` or `memory` metric—the two controllers will fight over replica counts versus container sizing. Run VPA in `Off` (recommendation) mode alongside HPA instead.
