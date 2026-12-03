---
title: "GitHub Actions Reusable Workflows & Matrix"
description: "Standardize multi-repo CI pipelines with typed GitHub Actions reusable workflows, dynamic JSON matrix sharding, OIDC federation, and concurrency cancels."
date: "2026-08-01"
author: "Sanjay"
category: "Tooling"
subcategory: "Automation"
tags:
  - GitHub Actions
  - CI/CD
  - Automation
  - Security
cover: "/images/github-actions-reusable-workflows-and-matrix.webp"
coverAlt: "Pipeline diagram showing a central reusable GitHub Actions workflow fanning out into dynamic matrix shards with OIDC auth"
published: true
featured: false
readingTime: auto
faq:
  - question: "What is the difference between a composite action and a reusable workflow?"
    answer: "Composite actions bundle multiple shell steps inside a single job, whereas reusable workflows (workflow_call) define entire multi-job pipelines with their own runners, secrets, and matrix strategies."
  - question: "Why pin third-party GitHub Actions to full commit SHAs instead of version tags?"
    answer: "Mutable tags like @v4 can be silently retargeted if an upstream maintainer account is compromised; pinning to a 40-character commit SHA guarantees immutable execution."
---

Copying a 180-line `.github/workflows/ci.yml` across twelve repositories works for a month—until you need to update a Node version, patch a caching bug, or rotate deployment credentials across all twelve pipelines simultaneously.

Combining **reusable workflows (`workflow_call`)**, **dynamic JSON matrices**, and **short-lived OIDC federation** turns fragmented YAML boilerplate into a versioned internal CI platform that integrates cleanly with [monorepo affected-task caching](/articles/pnpm-workspaces-and-monorepo-task-caching) and [Git branching workflows](/articles/git-and-github-workflows).

## Typed Reusable Workflows (`workflow_call`)

Reusable workflows live in a central `.github/workflows/` directory (either in a shared `.github` repo or your monorepo root) and expose typed `inputs` and explicit `secrets` contracts.

```yaml title=".github/workflows/reusable-node-ci.yml" {4-15,19-24}
name: Reusable Node CI

on:
  workflow_call:
    inputs:
      node-version:
        type: string
        default: "22"
      shard-count:
        type: number
        default: 4
    secrets:
      TURBO_TOKEN:
        required: false

permissions:
  contents: read
  id-token: write

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: pnpm/action-setup@a7487c7e89a18df2991f7f222e4898a00d66ddda # v4.1.0
      - run: pnpm vitest run --shard=${{ matrix.shard }}/${{ inputs.shard-count }}
```

> [!CAUTION]
> Always pin external `uses:` references to full 40-character commit SHAs with a trailing `# vX.Y.Z` comment, and restrict workflow `permissions` to least privilege (`contents: read`) rather than inheriting broad write tokens.

## Dynamic Matrices from Repository Changes

Static matrices waste runner minutes rebuilding unchanged services. Instead, add a fast `plan` job that outputs a JSON array via `$GITHUB_OUTPUT`, then feed `fromJson(needs.plan.outputs.targets)` into downstream matrix jobs.

```yaml title=".github/workflows/pr-deploy.yml" {9-13,18-22}
jobs:
  plan:
    runs-on: ubuntu-latest
    outputs:
      services: ${{ steps.detect.outputs.services }}
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
        with:
          fetch-depth: 0
      - id: detect
        run: |
          CHANGED=$(node scripts/detect-changed-services.mjs)
          echo "services=$CHANGED" >> "$GITHUB_OUTPUT"

  verify:
    needs: plan
    if: ${{ needs.plan.outputs.services != '[]' }}
    strategy:
      fail-fast: false
      matrix:
        service: ${{ fromJson(needs.plan.outputs.services) }}
    uses: ./.github/workflows/reusable-node-ci.yml
```

Notice line 17: guard the matrix job with `if: ${{ needs.plan.outputs.services != '[]' }}` because GitHub Actions fails a workflow run if `fromJson` resolves to an empty array.

## Concurrency Cancellation and OIDC Federation

Two small blocks eliminate most CI queue waste and credential risk:

- **Cancel stale PR runs**: Group runs by `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true` on pull requests—while keeping `cancel-in-progress: false` on `main` so production deploys never abort mid-flight.
- **Replace static cloud keys with OIDC**: Request `id-token: write` and exchange short-lived GitHub OIDC JWTs for scoped AWS IAM or GCP Workload Identity tokens instead of storing long-lived `AWS_SECRET_ACCESS_KEY` strings in repository secrets.

```yaml title=".github/workflows/deploy-oidc.yml" {2-5,11-16}
concurrency:
  group: deploy-${{ github.ref }}
  cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}

permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: aws-actions/configure-aws-credentials@ececac1a45f3b08a01d2dd070d28d111c5fe6722 # v4.1.0
        with:
          role-to-assume: arn:aws:iam::123456789012:role/github-oidc-deployer
          aws-region: us-east-1
```

### Versioning Reusable Workflows Safely

Treat shared CI workflows like library releases: tag immutable semantic versions (`@v2.4.0` or commit SHAs) rather than pointing every repository at `@main`. That lets platform teams test breaking runner or Node upgrades on a canary repository before rolling out a release PR across the rest of the organization.

| Mechanism | Scope / Limitation | Best Use Case |
| :--- | :--- | :--- |
| Reusable Workflow (`workflow_call`) | Max 4 nested levels; cannot mix local steps in caller job | Standardizing entire CI/deploy pipelines |
| Composite Action (`action.yml`) | Runs inside caller's existing job container | Sharing setup steps (checkout + pnpm + cache) |
| Dynamic `fromJson` Matrix | Hard cap of 256 generated matrix jobs per run | Sharding tests & changed microservice builds |

> [!TIP]
> Set `fail-fast: false` on test matrices during pull requests. Watching one flaky browser shard cancel three healthy shards hides real failures and forces engineers to re-run the entire workflow blind.

## Trade-offs: Centralization vs. Repo Autonomy

Extracting everything into opaque central workflows speeds up platform-wide security patching, but overly rigid templates frustrate teams needing custom build flags. Keep reusable workflows focused on **shared invariants** (checkout, OIDC auth, artifact signing, SBOM generation) while letting individual repositories pass small escape-hatch scripts or compose smaller composite actions.
