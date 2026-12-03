---
title: "Functional Error Handling with Result Types"
description: "Replace hidden exceptions with explicit Result<T, E> types, railway-oriented pipelines, exhaustive matching, and clean async error propagation."
date: "2026-10-01"
author: "Sanjay"
category: "Programming"
subcategory: "Functional"
tags:
  - Functional
  - TypeScript
  - Rust
  - Architecture
cover: "/images/functional-error-handling-result-types.webp"
coverAlt: "Railway-oriented Result<T, E> error handling pipeline diagram"
published: true
featured: false
readingTime: auto
---

Exceptions (`throw new Error(...)`) break local reasoning: a function's type signature `parseConfig(raw: string): Config` reveals nothing about the five failure modes hidden inside its call tree. By contrast, **Result types** (`Result<T, E>`) reify expected domain failures as ordinary return values, forcing callers to handle errors explicitly at compile time.

## Expected Failures vs. Unrecoverable Panics

Adopting `Result<T, E>` does not mean banning `throw` everywhere. Effective systems separate two fundamentally different categories of failure:

| Failure Category | Examples | Handling Mechanism | Recovery Strategy |
| :--- | :--- | :--- | :--- |
| Expected Domain / I/O Errors | Invalid input, `404 Not Found`, rate limit, expired token | `Result<T, E>` return value | Typed branch: retry, fallback, or surface user error |
| Programmer Bugs / Invariants | Null dereference, out-of-bounds index, corrupted state | Exception / `panic!` | Crash fast, log stack trace, restart worker |

> [!NOTE]
> Wrapping `JSON.parse` or `OutOfMemoryError` in `Result` everywhere creates noise if the caller has no meaningful recovery path. Reserve `Result<T, E>` for failures that callers can **predictably branch on or translate into protocol responses**.

## Designing a Lightweight `Result<T, E>` in TypeScript

You do not need a heavy functional framework to benefit from railway-oriented error handling. A minimal discriminated union plus `ok`, `err`, and `andThen` helpers fits in 35 lines and infers error unions cleanly.

```ts {1-3,13-22,29-39} title="src/lib/result.ts"
export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export function andThen<T, U, E1, E2>(
  res: Result<T, E1>,
  fn: (value: T) => Result<U, E2>
): Result<U, E1 | E2> {
  return res.ok ? fn(res.value) : res;
}

type ParseError =
  | { code: "EMPTY_INPUT" }
  | { code: "INVALID_PORT"; raw: string };

export function parsePort(raw: string): Result<number, ParseError> {
  const trimmed = raw.trim();
  if (!trimmed) return err({ code: "EMPTY_INPUT" });

  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return err({ code: "INVALID_PORT", raw });
  }
  return ok(port);
}
```

### Exhaustive Handling at Service Boundaries

Because `ParseError` is a discriminated union, TypeScript checks every error variant at the HTTP or CLI boundary. If someone adds `{ code: "RESERVED_PORT" }` to `ParseError` six months later, the compiler flags every unhandled `switch (res.error.code)` across the codebase.

```ts {5-14} title="src/handlers/server-config.ts"
export function formatPortResponse(raw: string): { status: number; message: string } {
  const res = parsePort(raw);
  if (res.ok) {
    return { status: 200, message: `Listening on ${res.value}` };
  }

  switch (res.error.code) {
    case "EMPTY_INPUT":
      return { status: 400, message: "Port value is required." };
    case "INVALID_PORT":
      return { status: 422, message: `Invalid TCP port: ${res.error.raw}` };
    default: {
      const _exhaustive: never = res.error;
      return _exhaustive;
    }
  }
}
```

For more patterns using discriminated unions and `never` exhaustiveness checks in TypeScript, see [TypeScript Best Practices for Maintainable Codebases](/articles/typescript-best-practices).

## Ergonomics Trade-Off: TypeScript vs. Rust

Why do `Result` types feel effortless in Rust while feeling slightly verbose in TypeScript or Go? Syntax support for **early-return propagation**.

- **In Rust**, the `?` operator (`let cfg = load_config()?;`) unwraps `Ok` or returns `Err` automatically, converting error types via `From` traits.
- **In TypeScript**, chaining async `Promise<Result<T, E>>` pipelines with `andThen` can introduce nested callbacks unless you adopt a `ResultAsync` helper (like `neverthrow`) or keep `if (!res.ok) return res;` flat early returns.

> [!TIP]
> In TypeScript, prefer flat `if (!res.ok) return res;` early returns inside `async` functions over deeply nested `.andThen(...).mapErr(...)` chains. Flat early returns preserve readable stack traces, breakpoint debugging, and native `async/await` control flow while retaining 100% type safety.

## Bridging Third-Party Throwing APIs

Wrap external throwing SDKs (such as `fetch`, `JSON.parse`, or database drivers) once at the adapter boundary using a `fromThrowable` wrapper, converting untyped `unknown` catches into narrow domain error objects immediately so `try/catch` never leaks into business logic.

To see how Rust enforces `Result` ownership and zero-cost error propagation natively in systems code, read [Rust Ownership and Zero-Cost Abstractions](/articles/rust-ownership-and-zero-cost-abstractions); for strict runtime boundary validation in Python services, see [Python Typing and Pydantic v2 Production Patterns](/articles/python-typing-and-pydantic-v2-patterns).

## Adoption Checklist

- [x] Use `Result<T, E>` for domain validation, parsing, and network boundary outcomes
- [x] Model `E` as a discriminated union of structured error objects rather than raw `string` messages
- [x] Keep `throw` reserved for unrecoverable invariant violations and programmer bugs
- [x] Add `never` exhaustiveness guards at UI and HTTP translation layers
