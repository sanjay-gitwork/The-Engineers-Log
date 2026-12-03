---
title: "Git and GitHub Workflows for High-Velocity Teams"
description: "Streamlining code review, trunk-based development, atomic commits, rebase hygiene, branch protections, and automated CI checks on GitHub."
date: "2026-11-08"
author: "Sanjay"
category: "Tooling"
subcategory: "Git"
tags:
  - Git
  - GitHub
  - CI/CD
  - Developer Experience
cover: "/images/git-workflows.webp"
coverAlt: "Git and GitHub Workflows editorial cover"
published: true
featured: false
readingTime: auto
---

Your Git history is a long-lived engineering artifact. When branches stay short-lived, commits remain atomic, and CI checks enforce invariants automatically, code review becomes fast and fearless.

## Trunk-Based Development Over Long-Lived Branches

Long-lived feature branches accumulate merge conflicts and delay integration feedback. Keep `main` continuously deployable by shipping small, focused pull requests behind feature flags when needed.

```bash title="Daily rebase workflow" {2-4}
git fetch origin
git rebase origin/main
git push --force-with-lease
```

Always prefer `--force-with-lease` over `--force`: it aborts if another teammate pushed commits to the shared branch while you were rebasing.

## Write Meaningful Commit Messages

Follow Conventional Commits so release notes, changelogs, and `git bisect` investigations stay legible months later:

- `feat(markdown): support katex math blocks and footnotes`
- `fix(search): preserve keyboard focus on modal open`
- `refactor(content): centralize frontmatter zod validation`
- `docs(readme): document local markdown authoring workflow`

## Automate Quality Gates with GitHub Actions

A lean CI workflow validates types, linting, content schemas, and production builds on every pull request before a reviewer even opens the diff.

```yaml {10-16} title=".github/workflows/ci.yml"
name: CI
on:
  pull_request:
    branches: [main]

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: "npm"
      - run: npm ci
      - run: npm run typecheck && npm run lint && npm run build
```

## Pull Request Review Etiquette

1. Keep PRs under ~300 changed lines whenever possible; split refactors from behavioral changes.
2. Include verification evidence (tests passed, screenshots for UI changes) in the PR description.
3. Distinguish blocking correctness issues from optional style suggestions using clear prefixes like `nit:`.
