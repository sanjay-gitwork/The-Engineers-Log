---
title: "Envelope Encryption and Zero-Downtime KMS Rotation"
description: "Design AES-256-GCM envelope encryption with per-record DEKs, KMS caching, key versioning, and non-blocking background rotation for sensitive data."
date: "2026-07-16"
author: "Sanjay"
category: "Security"
subcategory: "Cryptography"
tags:
  - Encryption
  - KMS
  - Cryptography
  - Security
cover: "/images/envelope-encryption-and-kms-key-rotation.webp"
coverAlt: "Envelope encryption architecture separating cloud KMS key-encrypting keys from local AES-GCM data keys"
published: true
featured: false
readingTime: auto
---

Sending every sensitive database field directly to AWS KMS, GCP Cloud KMS, or HashiCorp Vault over the network collapses under load: remote KMS APIs enforce strict per-second rate limits and add 5–30 ms of tail latency per call. **Envelope encryption** solves both problems by keeping bulk encryption local while confining master keys inside hardware security modules (HSMs).

## Two-Tier Key Hierarchy: KEKs and DEKs

Envelope encryption splits cryptographic responsibility into two layers:

1. **Data Encryption Key (DEK):** A unique 256-bit symmetric key generated locally via CSPRNG for a single record, tenant, or file. It encrypts the payload using **AES-256-GCM** (providing both confidentiality and tamper-evident authentication).
2. **Key Encryption Key (KEK):** A master key stored inside KMS that never leaves the HSM boundary. The application asks KMS to `Encrypt` (wrap) the DEK and persists the resulting `wrapped_dek` alongside the ciphertext.

```ts {6-11,17-22} title="src/crypto/envelope.ts"
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export interface SealedEnvelope {
  keyVersion: string;
  wrappedDek: Buffer;
  iv: Buffer;
  authTag: Buffer;
  ciphertext: Buffer;
}

export function encryptWithDek(plaintext: Buffer, dek: Buffer, aad: Buffer): { iv: Buffer; authTag: Buffer; ciphertext: Buffer } {
  const iv = randomBytes(12); // 96-bit unique nonce per AES-GCM encryption
  const cipher = createCipheriv("aes-256-gcm", dek, iv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { iv, authTag: cipher.getAuthTag(), ciphertext };
}

export function decryptWithDek(env: SealedEnvelope, dek: Buffer, aad: Buffer): Buffer {
  const decipher = createDecipheriv("aes-256-gcm", dek, env.iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(env.authTag);
  return Buffer.concat([decipher.update(env.ciphertext), decipher.final()]);
}
```

> [!CAUTION]
> Never reuse an Initialization Vector (`iv`) with the same AES-256-GCM key. Repeating an `(key, iv)` pair completely breaks GCM confidentiality and leaks the XOR of both plaintexts plus the authentication key. Generating a fresh per-record DEK or random 96-bit IV per write eliminates nonce collision risk.

### Binding Context with Additional Authenticated Data (AAD)

Always pass immutable record metadata—such as `tenant_id` and `record_id`—into `setAAD(aad)`. Even though AAD is not encrypted, GCM authenticates it cryptographically. If an attacker swaps the encrypted `ssn` column from User A's row into User B's row in a database dump, decryption immediately throws an authentication tag mismatch.

## Zero-Downtime KEK and DEK Rotation

Rotating a cloud KMS backing key automatically handles future `GenerateDataKey` calls, because KMS retains historical key versions to `Decrypt` older wrapped DEKs. However, compliance frameworks (PCI-DSS, SOC 2) often require re-wrapping historical ciphertexts under the current KEK version without halting traffic.

```sql {2-7} title="db/migrations/021_key_versioning.sql"
ALTER TABLE customer_kyc
  ADD COLUMN kek_version VARCHAR(32) NOT NULL DEFAULT 'kms-v1',
  ADD COLUMN wrapped_dek BYTEA NOT NULL,
  ADD COLUMN payload_iv BYTEA NOT NULL,
  ADD COLUMN payload_tag BYTEA NOT NULL,
  ADD COLUMN payload_ciphertext BYTEA NOT NULL;

CREATE INDEX idx_kyc_stale_kek ON customer_kyc (id)
  WHERE kek_version <> 'kms-v2';
```

A partial index (`WHERE kek_version <> 'kms-v2'`) lets a background worker batch-rewrap stale `wrapped_dek` blobs using `KMS.ReEncrypt`—without touching or re-encrypting the underlying `payload_ciphertext`—and guarantees smooth reads during migration. Pair this partial index pattern with [PostgreSQL query planner verification](/articles/postgres-query-planner-and-explain-analyze) to avoid lock contention during large backfills.

## Trade-Offs: Per-Record DEK vs. Cached Tenant DEK

| Strategy | KMS Calls per 10k Writes | Blast Radius if Memory Dumps | Crypto-Shredding Support |
| :--- | :--- | :--- | :--- |
| **Fresh DEK per Record** | 10,000 (unless using local `GenerateDataKey` batching) | Single record | Per-record deletion possible |
| **Tenant-Scoped DEK + 5m Cache** | 1 per tenant per 5 minutes | One tenant's active window | Instant tenant erasure via KMS delete |
| **Single Global DEK** | 1 per app instance startup | Entire database | Impossible without full re-encryption |

> [!TIP]
> Use **AWS Encryption SDK Data Key Caching** (or an in-memory LRU keyed by `(tenant_id, kek_version)` capped at 300 seconds and 1,000 messages) when throughput exceeds 1,000 writes/sec. Restrict KMS IAM policies tightly using [SPIFFE workload identities](/articles/spiffe-spire-and-workload-identity) so only the payment or KYC service role can invoke `kms:Decrypt` with the required encryption context.

## Searching Encrypted Columns Without Breaking Confidentiality

Standard SQL equality filters (`WHERE email = $1`) break once you encrypt PII with randomized AES-GCM IVs, because identical plaintexts produce completely different ciphertexts on every write. Avoid weakening AES-GCM with deterministic nonces; instead, store a separate **blind index** column computed via **HMAC-SHA-256** using a dedicated pepper key stored in KMS:

1. Normalize the plaintext (e.g., lowercase and trim email addresses) before computing `HMAC(pepper, normalized_email)`.
2. Truncate the HMAC to 64 or 128 bits if you want intentional bucket collisions that slow down frequency analysis while keeping B-Tree lookups fast.
3. Decrypt candidate rows locally and verify exact plaintext equality in application memory before returning results.
