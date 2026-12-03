---
title: "Semantic Versioning, Changesets, and Changelogs"
description: "Automate SemVer bumps, monorepo changesets, provenance attestations, and release notes with deterministic CI pipelines and clear deprecation policies."
date: "2026-06-25"
author: "Sanjay"
category: "OpenSource"
subcategory: "Releases"
tags:
  - SemVer
  - Releases
  - Monorepo
  - CI/CD
cover: "/images/semantic-versioning-changesets-and-changelogs.webp"
coverAlt: "Automated semantic versioning pipeline connecting changeset files to signed package releases"
published: true
featured: false
readingTime: auto
---

Manual release checklists are a reliable source of broken builds, forgotten changelog entries, and accidental breaking changes in patch releases. Treating versioning and changelog generation as deterministic build artifacts eliminates release-day guesswork—especially in multi-package monorepos.

## Semantic Versioning Contracts in Practice

Semantic Versioning (`MAJOR.MINOR.PATCH`) is a compatibility contract with your consumers, not a marketing label. A version bump communicates risk:

- **PATCH (`1.4.x`)**: Backward-compatible bug fixes, performance improvements, and internal refactors that do not alter observable behavior.
- **MINOR (`1.x.0`)**: Backward-compatible new APIs, optional configuration fields, and soft deprecation warnings.
- **MAJOR (`x.0.0`)**: Breaking public API removals, runtime version drops, or behavioral changes that can break existing callers.

> [!WARNING]
> Fixing a bug that downstream callers inadvertently depended on—Hyrum's Law in action—can still feel like a breaking change. Call out behavioral edge-case fixes prominently in release notes even when shipping a minor or patch bump.

### Comparing Release Automation Strategies

| Approach | Source of Truth | Monorepo Support | Human-Readable Notes |
| :--- | :--- | :--- | :--- |
| Conventional Commits (`semantic-release`) | Git commit subjects | Limited without plugins | Generated from commit headers |
| Changesets (`@changesets/cli`) | Per-PR Markdown intent files | First-class dependency graph | Authored specifically for users |
| Release Please | Commit history + release PR | Good via manifest config | Editable release PR body |

Commit-driven tooling works well for single-package services, but Changesets excels for libraries and SDKs because contributors write user-facing migration notes in the same PR as the code change, decoupled from noisy squash-merge commit titles.

## Managing Monorepo Releases with Changesets

A changeset file lives inside `.changeset/` and captures two pieces of metadata: which workspace packages changed and what bump type each requires.

```markdown {1-5} title=".changeset/warm-pandas-reply.md"
---
"@acme/sdk-core": minor
"@acme/sdk-react": patch
---

Add `retryAfterMs` hint to `RateLimitError` and forward it through React query hooks.
```

When `changeset version` runs, it calculates transitive dependency bumps automatically. If `@acme/sdk-core` gets a major bump and `@acme/sdk-react` declares a caret dependency on it, Changesets bumps `@acme/sdk-react` accordingly and rewrites internal `workspace:*` ranges to pinned registry versions before publishing.

### Enforcing Changeset Hygiene in CI

To prevent forgotten release notes, validate changeset presence on pull requests and automate the "Version Packages" PR on `main`:

```yaml {14-21} title=".github/workflows/release.yml"
name: Release
on:
  push:
    branches: [main]

permissions:
  contents: write
  pull-requests: write
  id-token: write

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          registry-url: "https://registry.npmjs.org"
      - run: npm ci
      - name: Create Release PR or Publish
        uses: changesets/action@v1
        with:
          publish: npm run release:publish
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
```

> [!TIP]
> Always set `id-token: write` and publish with `--provenance` (or equivalent OIDC attestation) so consumers can cryptographically verify that a tarball on npm or PyPI was built directly from a specific Git commit and CI workflow—see [SBOMs, Sigstore, and Verifiable npm Provenance](/articles/sbom-sigstore-and-npm-provenance).

## Writing Changelogs Humans Actually Read

Raw `git log` dumps are not changelogs. Downstream engineers upgrading dependencies during an incident scan release notes to answer three questions within ten seconds:

1. **What broke or changed behavior?** Lead every release note with `Breaking Changes` and exact before/after snippets.
2. **What security fixes or critical bugs were patched?** Link advisories or issue numbers clearly.
3. **What new capabilities or deprecations exist?** Group additions cleanly and include removal timelines for deprecated symbols.

### Pre-Release Channels and Deprecation Windows

Never jump straight from experimental code to a stable major release. Use pre-release tags (`2.0.0-alpha.0`, `2.0.0-rc.1`) to gather real-world integration feedback before locking APIs:

```bash {2,5} title="Pre-release mode workflow"
npx changeset pre enter rc
npx changeset version
git commit -am "chore: enter 2.0.0-rc cycle"
# When ready to promote to stable 2.0.0:
npx changeset pre exit
```

Pair pre-release testing with explicit deprecation windows—emit runtime warnings or JSDoc `@deprecated` annotations in `1.x` minor releases at least one minor cycle before removing APIs in `2.0`. Combining deterministic [Git and GitHub CI workflows](/articles/git-and-github-workflows) with well-governed [RFC processes](/articles/rfc-processes-and-open-source-maintainership) turns package releases from high-stress events into routine background automation.
