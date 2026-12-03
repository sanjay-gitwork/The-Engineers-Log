---
title: "Designing Ergonomic Developer CLIs"
description: "Build predictable developer CLIs with POSIX flags, TTY-aware JSON output, semantic exit codes, XDG config precedence, and actionable error messages."
date: "2026-08-13"
author: "Sanjay"
category: "Tooling"
subcategory: "CLI"
tags:
  - CLI
  - DX
  - Tooling
  - UNIX
cover: "/images/designing-ergonomic-developer-clis.webp"
coverAlt: "Terminal interface showing structured developer CLI flags, JSON pipe output, and semantic exit codes"
published: true
featured: false
readingTime: auto
faq:
  - question: "When should a CLI emit JSON versus formatted tables?"
    answer: "Emit human-friendly tables and spinners only when stdout is an interactive TTY and --json is unset; automatically switch to clean newline-delimited or structured JSON when piped or requested explicitly."
  - question: "Where should CLI tools store configuration and cache files?"
    answer: "Follow the XDG Base Directory specification (~/.config/<tool> for config, ~/.cache/<tool> for disposable caches) rather than cluttering the user's home directory with dotfiles."
---

A developer CLI is simultaneously an interactive UI for humans and a scriptable API for shell pipelines and [reusable CI automation workflows](/articles/github-actions-reusable-workflows-and-matrix). Tools that optimize only for colorful terminal spinners break `jq` pipelines; tools that dump raw JSON on every error frustrate engineers debugging at midnight.

Great CLIs follow timeless UNIX conventions while embracing modern developer ergonomics—predictable subcommand grammars, strict stdout/stderr separation, explicit configuration precedence, and recovery hints baked directly into failure output.

## Separate `stdout` Data from `stderr` Diagnostics

The single most impactful rule in CLI architecture is strict stream hygiene: **primary machine-readable output goes to `stdout`; progress spinners, warnings, and debug logs go exclusively to `stderr`**.

```ts title="src/cli/output.ts" {4-10,13-19}
export interface OutputContext {
  isTty: boolean;
  json: boolean;
  noColor: boolean;
}

export function detectOutputContext(): OutputContext {
  const isTty = Boolean(process.stdout.isTTY);
  const noColor = Boolean(process.env.NO_COLOR) || !isTty;
  const json = process.argv.includes('--json') || !isTty;
  return { isTty, json, noColor };
}

export function writeResult<T>(ctx: OutputContext, data: T, renderHuman: (d: T) => string) {
  if (ctx.json) {
    process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
    return;
  }
  process.stdout.write(`${renderHuman(data)}\n`);
}
```

Respecting `NO_COLOR` and checking `process.stdout.isTTY` guarantees that `mycli deploy list | jq '.[0].id'` works cleanly without stripping ANSI escape codes or spinner artifacts.

> [!WARNING]
> Never prompt for interactive confirmation (`Are you sure? [y/N]`) when `stdin` is not a TTY. Detect non-interactive environments early and fail fast with a message instructing callers to pass `--yes` or `--force`.

## Configuration Precedence and XDG Paths

Developers expect configuration overrides to follow a strict, unsurprising hierarchy from highest to lowest priority:

1. **Command-line flags** (`--region eu-west-1`)
2. **Environment variables** (`ACME_REGION=eu-west-1`)
3. **Project-local config** (`./.acmerc.json` or `./acme.config.ts`)
4. **User global config** (`$XDG_CONFIG_HOME/acme/config.toml` or `~/.config/acme/config.toml`)
5. **Built-in safe defaults**

Storing disposable artifacts—such as update check timestamps, OpenAPI schema caches, or authentication tokens—in `$XDG_CACHE_HOME` or `$XDG_STATE_HOME` rather than `$XDG_CONFIG_HOME` prevents users' dotfile repositories from filling up with binary noise. When a CLI reads secrets from disk, enforce `0600` POSIX permissions on credentials files and refuse to load group- or world-readable token stores.

### Designing Safe Environment Variable Overrides

Make every flag bind cleanly to a predictable uppercase environment variable (`--api-endpoint` → `ACME_API_ENDPOINT`), and log which source won when `--verbose` is active. That single diagnostic line saves hours when a stale shell export silently overrides a project config file.

## Semantic Exit Codes and Actionable Errors

Shell scripts and [monorepo task runners](/articles/pnpm-workspaces-and-monorepo-task-caching) rely on numeric exit codes rather than parsing English error strings. Standardize your exit table in documentation and enforce it across every subcommand.

| Exit Code | Meaning | Caller / CI Action |
| :--- | :--- | :--- |
| `0` | Success | Proceed to next pipeline step |
| `1` | Unexpected runtime failure | Retry or alert on-call |
| `2` | Invalid CLI usage or bad flags | Fix invocation; never retry |
| `3` | Authentication / permission denied | Refresh token or check IAM |
| `4` | Resource not found / precondition failed | Verify target slug or state |
| `130` | Interrupted via `SIGINT` (`Ctrl+C`) | Clean exit after trap cleanup |

### Write Error Messages That Suggest the Fix

Compare a generic stack trace against an actionable diagnostic:

```text title="stderr output comparison" {5-8}
# Unhelpful
Error: ENOENT: no such file or directory, open 'acme.toml'

# Actionable
error[E_CONFIG_MISSING]: No acme.toml found in F:\workspace\billing-api
  hint: Run `acme init` to generate a starter config, or pass `--config <path>`.
  docs: https://docs.acme.dev/cli/configuration#acme-toml
```

> [!TIP]
> Always support `--dry-run` on destructive or remote-mutating commands (`deploy`, `prune`, `migrate`) and print the exact API calls or file diffs that *would* execute before asking engineers to commit changes.

## Subcommand Grammar and Discoverability

Adopt the `<noun> <verb>` (or `<verb> <noun>`) grammar consistently across the entire binary—never mix `acme deploy create` with `acme delete-service`. Provide shell completions (`acme completion bash|zsh|fish|powershell`) generated straight from your argument parser schema so flags never drift out of sync with documentation.

The trade-off with strict POSIX flags and explicit `--json` schemas is slightly more boilerplate upfront compared to quick script wrappers. Yet once engineers trust that exit codes, `--help` text, and piped output never break across minor releases, your CLI becomes reliable infrastructure rather than a fragile convenience wrapper.
