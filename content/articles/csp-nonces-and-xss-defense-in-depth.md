---
title: "Strict CSP Nonces and XSS Defense in Depth"
description: "Stop script injection with per-request cryptographic CSP nonces, strict-dynamic propagation, Trusted Types DOM sinks, and violation reporting."
date: "2026-07-19"
author: "Sanjay"
category: "Security"
subcategory: "AppSec"
tags:
  - CSP
  - XSS
  - AppSec
  - BrowserSecurity
cover: "/images/csp-nonces-and-xss-defense-in-depth.webp"
coverAlt: "Browser Content Security Policy nonce validation and Trusted Types DOM sink guardrails"
published: true
featured: false
readingTime: auto
---

Allowlist-based Content Security Policies (`script-src 'self' https://cdn.example.com`) routinely fail security audits because open redirects, JSONP endpoints, and user-uploaded assets on allowlisted CDNs turn trusted hosts into script-execution gadgets. A **nonce-based Strict CSP** paired with **Trusted Types** closes both server-rendered injection and client-side DOM XSS.

## Generating Per-Request Cryptographic Nonces

A CSP nonce must be unguessable (**at least 128 bits** from a CSPRNG) and **regenerated on every HTTP response**. Reusing a static nonce or caching an HTML shell containing a nonce at your CDN invalidates the protection entirely because an attacker can read the cached nonce and inject matching `<script nonce="...">` tags.

```ts {3-9,15-19} title="src/middleware/csp.ts"
import { randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export function applyStrictCsp(req: NextRequest, res: NextResponse): string {
  const nonce = randomBytes(16).toString("base64");
  const csp = [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
    "report-to csp-endpoint",
  ].join("; ");

  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("x-nonce", nonce);
  return nonce;
}
```

Notice two subtle details in that header:

1. **`'strict-dynamic'`** allows a nonced bootstrap script to load downstream chunks dynamically (vital for Webpack, Vite, or Next.js code splitting) while ignoring host allowlists and `'unsafe-inline'` in modern browsers.
2. **Legacy fallback:** Including `'unsafe-inline'` alongside `'nonce-...'` and `https:` acts solely as a backward-compatibility fallback for decades-old browsers—modern browsers ignore `'unsafe-inline'` whenever a nonce or hash is present.

> [!WARNING]
> Never omit `base-uri 'none'` (or `'self'`). Without it, an attacker who injects a `<base href="https://evil.test/">` tag can hijack every relative `<script src="/app.js">` tag—even when those tags already carry your valid server-generated nonce.

## Eliminating DOM XSS with Trusted Types

Even with a strict CSP blocking inline scripts, client-side JavaScript can introduce **DOM XSS** by passing unsanitized query parameters or API strings into dangerous sinks such as `element.innerHTML`, `document.write`, or `eval`. Enabling `require-trusted-types-for 'script'` instructs the browser to reject raw strings at those sinks unless wrapped by an audited policy object.

```ts {3-10} title="src/security/trustedTypes.ts"
import DOMPurify from "dompurify";

export const sanitizerPolicy =
  typeof window !== "undefined" && window.trustedTypes
    ? window.trustedTypes.createPolicy("app-html", {
        createHTML: (dirty: string) =>
          DOMPurify.sanitize(dirty, { RETURN_TRUSTED_HTML: false }),
      })
    : null;
```

Centralizing sanitization inside a single named policy ensures security reviewers only have to audit `createPolicy` call sites rather than hundreds of UI components. Combine DOM sink hardening with [short-lived OAuth2 PKCE sessions](/articles/oauth2-pkce-and-short-lived-jwt-sessions), [resilient API error serialization](/articles/api-design-principles), and [SBOMs, Sigstore, and Verifiable npm Provenance](/articles/sbom-sigstore-and-npm-provenance) so both runtime responses and third-party supply-chain dependencies stay verifiable.

## Comparing CSP Rollout Strategies

| Strategy | CDN Cache Compatibility | Third-Party Widget Friction | Protection Against DOM XSS |
| :--- | :--- | :--- | :--- |
| **Per-Request Nonce + `strict-dynamic`** | Dynamic HTML only (no full-page CDN cache) | Low (bootstrap script loads children) | Partial unless paired with Trusted Types |
| **SHA-256 Script Hashes** | High (static/SSG HTML cacheable) | Medium (hash breaks on inline edits) | Partial unless paired with Trusted Types |
| **Host Allowlist (`'self' cdn.*`)** | High | High (constant domain churn) | Weak (vulnerable to JSONP/CDN gadgets) |

## Safe Rollout with Report-Only Telemetry

Never flip a strict CSP straight into blocking mode on an existing production application. Deploy `Content-Security-Policy-Report-Only` first with the `Reporting-Endpoints` header pointing to an ingestion route:

- Collect violation reports for **7–14 days** across all user flows and browser extensions.
- Filter known browser-extension noise (`moz-extension://`, `chrome-extension://`) before alerting.
- Enforce `Content-Security-Policy` once zero first-party violations appear over a full release cycle, keeping `Report-Only` active for stricter experimental directives like `trusted-types`.

> [!TIP]
> If your marketing or docs pages must be statically cached at a CDN edge, replace per-request nonces with **SHA-256 script hashes** computed during your static build so edge caching stays intact without weakening `script-src`.

## Pitfalls with Nonces in SSR Streaming and Inline Styles

Implementing nonces across modern React or Next.js streaming SSR pipelines introduces two subtle edge cases engineers frequently miss:

- **Hydration attribute stripping:** Browsers intentionally hide the `nonce` attribute from `element.getAttribute("nonce")` in the DOM after parsing to stop CSS attribute-selector exfiltration (`script[nonce^="a"]`), exposing it only via `element.nonce`. Client hydration frameworks must ignore `nonce` mismatches rather than tearing down server-rendered `<script>` nodes.
- **Avoid `style-src 'unsafe-inline'` surprises:** While inline `<style>` tags cannot execute JavaScript directly, CSS injection can still exfiltrate CSRF tokens or hidden inputs via background-image URL requests. Prefer external stylesheets or hashed inline styles over blanket `'unsafe-inline'`, and lock `connect-src` strictly to your first-party API origins.
