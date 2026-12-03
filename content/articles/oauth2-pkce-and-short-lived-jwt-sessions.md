---
title: "OAuth2 PKCE and Short-Lived JWT Sessions"
description: "Implement OAuth 2.1 Authorization Code with PKCE, BFF token mediation, rotating refresh tokens, and short-lived EdDSA JWT sessions for web apps."
date: "2026-07-28"
author: "Sanjay"
category: "Security"
subcategory: "Auth"
tags:
  - OAuth2
  - PKCE
  - JWT
  - Security
cover: "/images/oauth2-pkce-and-short-lived-jwt-sessions.webp"
coverAlt: "Cryptographic lock and token flow diagram for OAuth2 PKCE and short-lived JWT sessions"
published: true
featured: false
readingTime: auto
---

Browser-based applications can no longer rely on the legacy Implicit Flow or long-lived bearer tokens cached in `localStorage`. OAuth 2.1 standardizes the Authorization Code flow with Proof Key for Code Exchange (PKCE) for both public and confidential clients, pairing it with short-lived access tokens and hardened refresh token rotation.

## Why PKCE Closes Authorization Code Interception

Without PKCE, an attacker who intercepts a redirect URI callback on a shared OS custom URL scheme or compromised browser extension can exchange the authorization `code` for tokens. PKCE binds the initial authorization request to the final token exchange using a per-flow cryptographic `code_verifier` and its SHA-256 `code_challenge`.

```ts {3-6,9-13} title="src/auth/pkce.ts"
import { createHash, randomBytes } from "node:crypto";

export function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function buildAuthorizeUrl(clientId: string, redirectUri: string, state: string, challenge: string): string {
  const url = new URL("https://auth.example.com/oauth2/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", state);
  return url.toString();
}
```

Always enforce `S256` and reject `plain` on your authorization server. Store the `verifier` and `state` in an encrypted, `HttpOnly`, `SameSite=Lax` cookie scoped to the `/auth/callback` path so client-side JavaScript never reads the verifier.

## Short-Lived EdDSA JWTs and Refresh Token Rotation

Access tokens should expire in **5 to 15 minutes** and use asymmetric **EdDSA (`Ed25519`)** or `ES256` signatures rather than shared HMAC secrets. Resource servers validate signatures offline using a cached JWKS endpoint while keeping the revocation window tiny.

> [!CAUTION]
> Never store refresh tokens or long-lived access tokens in `localStorage` or `sessionStorage`. Any third-party script or XSS payload on the origin can exfiltrate them silently; pair token isolation with [strict CSP nonces and XSS defense](/articles/csp-nonces-and-xss-defense-in-depth).

To prevent stolen refresh tokens from granting indefinite access, implement **refresh token family rotation with reuse detection**:

1. Every `/oauth/token` refresh call mints a brand-new refresh token (`rt_n+1`) and marks `rt_n` as consumed inside a single database transaction.
2. Each token belongs to a `family_id` created during the initial login.
3. If a previously consumed refresh token is presented again, revoke the entire `family_id` immediately and force re-authentication.

```sql {2-6,11-14} title="db/migrations/014_refresh_families.sql"
CREATE TABLE refresh_tokens (
  token_hash BYTEA PRIMARY KEY,
  family_id UUID NOT NULL,
  user_id UUID NOT NULL,
  consumed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_refresh_family ON refresh_tokens (family_id)
  WHERE revoked_at IS NULL;
```

### Handling Concurrent Tab Refreshes

Single-page applications often fire parallel API requests when a user wakes a laptop with an expired access token. Without coordination, two tabs racing to rotate `rt_n` will trigger false-positive reuse revocation.

- **Server-side grace window:** Allow a consumed refresh token to return the already-minted successor for **5–10 seconds** when the client IP and device fingerprint match, or return `409 Conflict` with a short retry backoff.
- **Client-side Web Locks:** Wrap the refresh call in `navigator.locks.request("auth-refresh", ...)` in browsers, or centralize refreshes inside a Backend-for-Frontend (BFF) proxy.

## Architectural Trade-Offs: BFF Proxy vs. Direct SPA Tokens

| Architecture | Token Storage | XSS Exposure | Operational Overhead | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| **SPA + BFF Proxy** | Encrypted `HttpOnly` cookie | Low (cookies unreadable to JS) | Medium (stateful edge proxy) | Financial, B2B SaaS, high-security web apps |
| **Pure SPA + In-Memory JWT** | JS closure + silent refresh | Medium (active XSS can call APIs) | Low (static CDN frontend) | Public tools with low-sensitivity scopes |
| **DPoP-Bound SPA Tokens** | IndexedDB CryptoKey | Low-Medium (sender-constrained) | High (custom gateway validation) | Regulated APIs without BFF layer |

> [!TIP]
> For enterprise web platforms, a lightweight **Backend-for-Frontend (BFF)** running on your API gateway or edge middleware gives you the cleanest security posture. The browser only sees a `Secure`, `HttpOnly`, `SameSite=Lax` session cookie, while the BFF exchanges the PKCE code, caches tokens in Redis, and injects short-lived JWTs toward downstream services designed with strong [API design principles](/articles/api-design-principles).

### Verifying Claims Beyond the Signature

Signature verification alone is insufficient. Every resource server middleware must reject tokens missing `iss`, `aud` matching the service identifier, `exp` within a strict 30-second clock-skew budget, and explicit `scope` checks per route handler. Treating `sub` and `scope` validation as mandatory middleware guarantees that tokens leaked from one microservice cannot be replayed against another.
