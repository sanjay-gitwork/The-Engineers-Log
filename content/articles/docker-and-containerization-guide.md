---
title: "Docker and Containerization for Production Services"
description: "Hardening Node.js and web containers using multi-stage Dockerfiles, layer caching, non-root users, and minimal runtime images."
date: "2026-11-16"
author: "Sanjay"
category: "Cloud"
subcategory: "Containers"
tags:
  - Docker
  - Containers
  - DevOps
  - Security
cover: "/images/docker-containers.webp"
coverAlt: "Docker and Containerization editorial cover"
published: true
featured: false
readingTime: auto
---

A production container image should be **small**, **reproducible**, **fast to build**, and **hardened by default**. Shipping build compilers, package caches, and root privileges into production unnecessarily expands both deploy times and attack surface.

## Multi-Stage Builds Eliminate Build Bloat

By separating dependency installation, compilation, and the final runtime into distinct stages, your deployed image contains only compiled artifacts and production dependencies.

```dockerfile {1-2,10-12,18-24} title="Dockerfile"
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```

## Layer Ordering Matters for CI Speed

Docker invalidates cached layers sequentially from the first modified instruction:

1. Copy `package.json` and lockfiles **before** source code so `npm ci` only re-runs when dependencies change.
2. Add a strict `.dockerignore` excluding `node_modules`, `.next`, `.git`, and `.env*` files.
3. Leverage BuildKit cache mounts when compiling native dependencies.

## Image Size & Hardening Matrix

| Configuration | Typical Image Size | Non-Root User | Shell Present |
| :--- | :--- | :--- | :--- |
| Naive `node:22` | ~1.1 GB | No | Yes |
| Multi-stage `node:22-alpine` | ~160 MB | Yes (explicit) | BusyBox |
| Multi-stage Distroless | ~125 MB | Yes (default) | No |

## Container Hygiene Checklist

- [x] Pin base image digests or minor tags (`node:22.14-alpine`)
- [x] Run application processes as an unprivileged UID (`USER nextjs`)
- [x] Configure `HEALTHCHECK` or orchestrator readiness probes
- [x] Scan images for CVEs in CI before pushing to a registry

> [!WARNING]
> Never bake secrets into `ENV` or `ARG` layers—anything committed to an image layer remains inspectable via `docker history`. Inject secrets strictly at runtime.

Lean multi-stage images also shorten container pull and cold-start latency when running containerized functions—see [Serverless Cold Starts and Connection Reuse](/articles/serverless-cold-starts-and-connection-reuse) for runtime pooling and startup strategies.
