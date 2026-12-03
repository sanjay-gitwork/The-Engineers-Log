---
title: "Turbopack, Vite, and Incremental Bundling"
description: "Compare Vite native ESM dev servers and Turbopack incremental computation graphs, barrel-file penalties, persistent caching, and HMR latency trade-offs."
date: "2026-08-10"
author: "Sanjay"
category: "Tooling"
subcategory: "Build"
tags:
  - Vite
  - Turbopack
  - Bundlers
  - Performance
cover: "/images/turbopack-vite-and-incremental-bundling.webp"
coverAlt: "Comparison diagram of Vite unbundled native ESM serving versus Turbopack fine-grained incremental computation graph"
published: true
featured: false
readingTime: auto
faq:
  - question: "Why does Vite sometimes slow down on very large enterprise apps?"
    answer: "Because Vite serves unbundled ES modules over HTTP during development, importing huge icon libraries or deep barrel files can trigger thousands of browser module requests on cold loads."
  - question: "How does Turbopack achieve near-constant HMR times regardless of app size?"
    answer: "Turbopack uses a Rust-based incremental computation engine (Turbo engine) that memoizes function-level module transforms and invalidates only the affected subgraph on file edits."
---

Waiting 25 seconds for a local dev server to rebuild after changing a single CSS token destroys developer flow. Over the past five years, JavaScript build tooling shifted away from eager full-graph bundlers toward two distinct architectures: **native ESM dev servers** (pioneered by Vite) and **fine-grained incremental computation graphs** (pioneered by Turbopack).

Understanding how each engine schedules work—and where hidden bottlenecks like barrel files sneak back in—helps teams configure fast feedback loops across [large pnpm monorepos](/articles/pnpm-workspaces-and-monorepo-task-caching).

## How Vite Splits Cold Start from Production Bundling

Vite bypasses upfront bundling in development completely:

- **Pre-bundling dependencies**: On first start, `esbuild` compiles `node_modules` (including CommonJS packages) into single cached ESM chunks inside `node_modules/.vite`.
- **On-demand ESM transforms**: Application source files are transformed by Rollup-compatible plugins and served straight to the browser over native `<script type="module">` only when requested by the active route.
- **Production parity gap**: Production builds traditionally invoke Rollup (now transitioning to Rolldown in newer Vite pipelines), meaning dev-only ESM quirks occasionally diverge from the production chunk graph.

## How Turbopack Uses Incremental Memoization

Turbopack takes a different approach: it bundles in both development and production, powered by a Rust demand-driven computation graph inspired by Salsa and Build Systems à la Carte. Every read, parse, resolve, and emit step is a pure memoized task tracked by fine-grained dependencies.

When you edit `Button.tsx`, Turbopack re-runs *only* the invalidated AST transform and module-graph edges touching `Button.tsx`—never re-walking the other 14,000 modules in the repository. Because the browser receives coalesced HMR chunks instead of thousands of raw ESM files, cold page transitions stay fast even on massive multi-app codebases.

| Architecture Trait | Vite (Dev ESM + Rollup/Rolldown) | Turbopack (Incremental Rust Graph) |
| :--- | :--- | :--- |
| Cold server boot | Instant (`< 300ms`) | Fast (`< 500ms`, lazy per-route) |
| Large uncached page load | Can trigger 1,000+ HTTP ESM requests | Batched chunks (10–30 requests) |
| Dev/Prod bundler parity | Two engines (esbuild + Rollup) until Rolldown | Unified Rust graph for dev & prod |
| Plugin ecosystem | Massive Rollup/Vite JS plugin ecosystem | Subset of Webpack loaders + native Rust |

## The Silent Killer: Barrel Files (`index.ts`)

Regardless of whether you run Vite or Turbopack, re-export barrel files (`export * from './components'`) sabotage incremental bundling. Importing a single `<Badge />` from `@acme/ui` forces the bundler to parse, resolve, and watch every transitive module exported by `@acme/ui/src/index.ts`.

```ts title="vite.config.ts" {5-11}
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  optimizeDeps: {
    // Pre-bundle heavy CJS/ESM icon packs so dev doesn't issue 1,500 HTTP requests
    include: ['lucide-react', '@acme/ui'],
  },
  server: {
    warmup: {
      clientFiles: ['./src/routes/dashboard.tsx', './src/layouts/AppShell.tsx'],
    },
  },
  plugins: [react()],
});
```

> [!CAUTION]
> Avoid `export * from ...` inside internal UI component libraries. Prefer explicit subpath exports in `package.json` (`"@acme/ui/button": "./src/button.tsx"`) or enable Next.js `optimizePackageImports` so unused components are never parsed during HMR.

## Persistent Caching and Diagnostic Trade-offs

When dev builds still feel sluggish, measure before guessing using [Node.js CPU flamegraphs](/articles/flamegraphs-and-nodejs-heap-profiling) or `DEBUG=vite:transform` / Turbopack trace outputs:

- **Watch PostCSS and Tailwind globs**: Overly broad content globs (`**/*.tsx` scanning `node_modules`) force style engines to re-scan thousands of files on every save.
- **Avoid heavy Babel macros**: Custom JS AST plugins running inside Babel serialize work on the main Node thread and negate Rust/esbuild speedups.
- **Keep source maps scoped**: Use `cheap-module-source-map` in dev rather than full inline source maps with original sources for external packages.
- **Persistent disk cache trade-offs**: Cold CI builds and branch switches benefit enormously when the bundler serializes its computation graph to disk. Vite caches `node_modules/.vite` across restarts, while Turbopack's persistent caching stores compiled module artifacts on disk so switching between large feature branches avoids re-parsing unchanged workspaces.

### Server Components and SSR Graph Boundaries

Modern full-stack frameworks bundle *two* module graphs—one for browser bundles and one for server environments (`react-server` or edge workers). Keep server-only database clients (`pg`, `ioredis`) isolated behind `server-only` boundary checks or `.server.ts` suffixes so neither Vite SSR nor Turbopack accidentally pulls Node built-ins into client chunks.

```json title="packages/ui/package.json" {3-7}
{
  "name": "@acme/ui",
  "exports": {
    "./button": "./src/components/Button.tsx",
    "./modal": "./src/components/Modal.tsx",
    "./table": "./src/components/DataTable.tsx"
  }
}
```

> [!TIP]
> If your team relies heavily on custom Rollup plugins or framework-agnostic SPAs, Vite remains the simplest, most extensible choice. Choose Turbopack when working inside large Next.js monorepos where unbundled ESM network waterfalls hurt cold navigation latency.
