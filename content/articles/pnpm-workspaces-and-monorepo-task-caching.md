---
title: "pnpm Workspaces and Monorepo Task Caching"
description: "Eliminate phantom dependencies with strict pnpm workspaces, Turborepo content-hash remote caching, fine-grained task inputs, and CI affected filtering."
date: "2026-08-07"
author: "Sanjay"
category: "Tooling"
subcategory: "Monorepos"
tags:
  - pnpm
  - Turborepo
  - Monorepo
  - CI/CD
cover: "/images/pnpm-workspaces-and-monorepo-task-caching.webp"
coverAlt: "Dependency graph illustrating pnpm content-addressable store and Turborepo remote cache task orchestration"
published: true
featured: false
readingTime: auto
faq:
  - question: "What is a phantom dependency and how does pnpm prevent it?"
    answer: "A phantom dependency occurs when code imports a package it never declared in its own package.json because npm or Yarn hoisted it to the root node_modules. pnpm uses a non-flat symlinked node_modules structure so packages can only resolve their explicit dependencies."
  - question: "How do I prevent Turborepo cache poisoning across environment variables?"
    answer: "Declare every build-time environment variable in turbo.json under env or globalEnv so different values produce distinct cache hashes."
---

Monorepos promise atomic cross-package refactors and shared tooling, yet poorly configured repositories quickly degrade into 40-minute CI builds and mysterious "works on my machine" dependency resolution bugs.

Pairing **pnpm workspaces** (for strict, disk-efficient dependency graphs) with **Turborepo** (for content-addressed task caching) keeps local and CI builds proportional to what actually changed—even when paired with fast bundlers like [Vite and Turbopack](/articles/turbopack-vite-and-incremental-bundling).

## Strict Dependency Isolation with pnpm

Traditional flat `node_modules` hoisting lets `apps/web` import `lodash` silently just because a sibling workspace happened to depend on it. When that sibling upgrades or removes `lodash`, `apps/web` breaks in production.

pnpm stores every package version once in a global content-addressable store and wires strict symlinks inside each workspace's `node_modules`, making undeclared imports fail immediately at build time.

```yaml title="pnpm-workspace.yaml" {1-4,6-10}
packages:
  - "apps/*"
  - "packages/*"
  - "!**/test-fixtures/**"

catalog:
  typescript: "5.8.2"
  vitest: "3.1.0"
  zod: "3.24.2"
```

Using `pnpm` **Catalogs** (lines 6–9) centralizes shared dependency versions so packages reference `"zod": "catalog:"` in their `package.json`, preventing subtle version skew across 30 internal libraries without sacrificing strict resolution.

> [!CAUTION]
> Never set `shamefully-hoist=true` globally in `.npmrc` to silence a broken legacy package. Instead, add targeted `public-hoist-pattern[]` rules or patch the offending package with `pnpm patch` so strict isolation stays intact for the rest of the monorepo.

## Content-Addressed Task Graphs in `turbo.json`

Turborepo hashes each package's source inputs, lockfile state, upstream dependency outputs, and declared environment variables before running a task. On a cache hit, it replays stored outputs and logs in milliseconds.

```json title="turbo.json" {4-12,14-18}
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["tsconfig.base.json"],
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["$TURBO_DEFAULT$", "!README.md", "!**/*.test.ts"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"],
      "env": ["NEXT_PUBLIC_API_URL", "SENTRY_DSN"]
    },
    "typecheck": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "test": {
      "dependsOn": ["build"],
      "inputs": ["src/**", "tests/**", "vitest.config.ts"]
    }
  }
}
```

Notice two critical optimizations in lines 7 and 17: excluding `!**/*.test.ts` from `build` inputs ensures editing a unit test never invalidates production build caches, while scoping `typecheck` outputs to `[]` caches TypeScript exit status and terminal output cleanly.

## Local vs. Remote Caching Trade-offs

| Cache Mode | Setup Complexity | Speedup Source | Primary Pitfall |
| :--- | :--- | :--- | :--- |
| Local `.turbo` only | Zero | Rebuilds skipped on same laptop | Fresh CI runners start cold every run |
| Shared Remote Cache | Low–Medium | CI & teammates share artifacts | Undeclared `env` vars cause cache poisoning |
| Remote Cache + `--affected` | Medium | Runs only changed subgraph | Requires full `fetch-depth: 0` git history |

### Filtering CI to Affected Subgraphs

In [GitHub Actions matrix pipelines](/articles/github-actions-reusable-workflows-and-matrix), combine Turborepo's `--affected` flag (or `--filter=...[origin/main]`) with remote caching:

- **PR checks**: Run `pnpm turbo run lint typecheck test --affected` so a one-line fix in `apps/docs` skips heavy API integration suites.
- **Main branch merges**: Run the full graph with remote cache writes enabled so feature branches inherit warm artifacts for unchanged packages.
- **Pin node/pnpm versions**: Enable Corepack and store `packageManager: "pnpm@10.6.0"` in root `package.json` so lockfile hashing stays identical between macOS laptops and Linux CI containers.
- **Separate `devDependencies` from runtime deploys**: Use `pnpm deploy --filter=@acme/api --prod /out` when assembling Docker images so final containers copy only production dependencies and compiled artifacts rather than the entire workspace tree.

### Avoiding Cache Thrashing on Generated Code

Code generators (Prisma clients, GraphQL codegen, OpenAPI TypeScript SDKs) frequently rewrite timestamps or non-deterministic key orderings, which silently busts downstream Turborepo hashes. Run codegen deterministically before `build` via `dependsOn: ["^codegen"]`, strip volatile headers, and list generated directories explicitly in `outputs` so CI restores them from cache without running codegen twice.

> [!WARNING]
> Always pass `actions/checkout` with `fetch-depth: 0` when using `--affected` or `--filter=[origin/main]`. Shallow clones lack merge-base commits, causing CI to either skip everything silently or fall back to full builds.

## Trade-offs: Monorepo Coordination Overhead

Monorepos eliminate cross-repo PR dances and version publishing lag, but they concentrate CI contention and require disciplined `CODEOWNERS` governance. Investing early in strict `pnpm` boundaries, narrow `inputs` globs, and verified `env` declarations keeps build times flat as the codebase scales from five packages to two hundred.
