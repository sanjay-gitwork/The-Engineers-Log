---
title: "SBOMs, Sigstore, and Verifiable npm Provenance"
description: "Harden CI/CD pipelines with CycloneDX SBOMs, keyless Sigstore Cosign signatures, OIDC npm provenance attestations, and admission policy gates."
date: "2026-07-22"
author: "Sanjay"
category: "Security"
subcategory: "SupplyChain"
tags:
  - Sigstore
  - SBOM
  - SupplyChain
  - DevSecOps
cover: "/images/sbom-sigstore-and-npm-provenance.webp"
coverAlt: "Software supply chain attestation pipeline showing SBOM generation, Sigstore signing, and npm provenance"
published: true
featured: false
readingTime: auto
---

Modern production compromises rarely exploit zero-day vulnerabilities in your own code—they target build pipelines, compromised maintainer accounts, and unverified transitive dependencies. Securing the software supply chain requires three verifiable artifacts produced automatically at build time: a **Software Bill of Materials (SBOM)**, **cryptographic container signatures**, and **SLSA build provenance**.

## Generating Actionable CycloneDX SBOMs

An SBOM is only useful when generated directly from resolved build graphs (`package-lock.json`, `go.sum`, or container filesystem layers) rather than hand-maintained spreadsheets. **CycloneDX** and **SPDX** are the two dominant formats; CycloneDX excels for application security because it captures dependency relationships, cryptographic hashes, and VEX (Vulnerability Exploitability eXchange) status natively.

- **Attach SBOMs to OCI registries:** Store the SBOM as an OCI referrer artifact alongside the container digest rather than embedding it inside the runtime image.
- **Pin base images by SHA-256 digest:** Combining digest pinning with hardened [container build practices](/articles/docker-and-containerization-guide) guarantees that tomorrow's rebuild inspects the exact same OS packages.

## Keyless Signing and Provenance with Sigstore and npm

Long-lived GPG or cosign private keys stored in CI secrets create a single point of compromise. **Sigstore** replaces static keys with ephemeral keypairs minted via short-lived **OIDC workload identities** from GitHub Actions, GitLab CI, or [SPIFFE workload identity](/articles/spiffe-spire-and-workload-identity), recording every signature in the immutable **Rekor** transparency log.

```yaml {11-15,24-28,33-37} title=".github/workflows/release-attestation.yml"
name: Release and Attest
on:
  push:
    tags: ["v*"]

permissions:
  contents: read
  id-token: write
  packages: write

jobs:
  publish-and-sign:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          registry-url: "https://registry.npmjs.org"

      - run: npm ci
      - run: npm publish --provenance --access public
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}

      - name: Generate CycloneDX SBOM and Sign Container
        run: |
          npx @cyclonedx/cyclonedx-npm --output-file sbom.cdx.json
          cosign sign --yes ghcr.io/acme/web-api@${{ steps.build.outputs.digest }}
          cosign attest --yes --predicate sbom.cdx.json --type cyclonedx \
            ghcr.io/acme/web-api@${{ steps.build.outputs.digest }}
```

Running `npm publish --provenance` instructs the npm CLI to request a GitHub OIDC token, bind the package tarball SHA-512 digest to the exact repository commit and workflow file, and publish an in-toto SLSA attestation directly to the npm registry and Rekor.

> [!IMPORTANT]
> Set `permissions: id-token: write` only on the specific release job—never at the workflow top level—so untrusted PR test jobs cannot mint OIDC tokens that impersonate your release pipeline.

## Enforcing Signatures at Admission Time

Generating signatures without enforcing them at deploy time provides zero runtime protection. Configure your Kubernetes cluster with **Kyverno** or Sigstore's **Policy Controller** to verify both the OIDC issuer and the exact workflow repository before scheduling any pod.

```yaml {8-15} title="k8s/policies/verify-cosign.yaml"
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: verify-production-images
spec:
  validationFailureAction: Enforce
  rules:
    - name: verify-sigstore-keyless
      match:
        any:
          - resources:
              kinds: ["Pod"]
              namespaces: ["production"]
      verifyImages:
        - imageReferences: ["ghcr.io/acme/*"]
          attestors:
            - entries:
                - keyless:
                    subject: "https://github.com/acme/web-api/.github/workflows/release-attestation.yml@refs/tags/v*"
                    issuer: "https://token.actions.githubusercontent.com"
```

## Trade-Offs Across Verification Strategies

| Strategy | Key Management | Offline / Air-Gap Support | Auditability | Main Operational Risk |
| :--- | :--- | :--- | :--- | :--- |
| **Sigstore Keyless + Rekor** | Zero static keys (OIDC) | Requires mirrored Rekor/Fulcio | Public transparency log | Public log exposes workflow/repo metadata |
| **Cosign KMS-Backed Keys** | Cloud KMS IAM policies | High (local trust root) | CloudTrail / KMS audit | IAM misconfiguration allows unauthorized signing |
| **Registry-Only Digest Pinning** | None | High | Git history only | Proves immutability, not build origin |

> [!TIP]
> If your organization handles proprietary internal packages whose repository names must stay private, deploy a private Sigstore instance or use KMS-backed Cosign keys rather than the public Rekor ledger, which permanently records OIDC subject URLs.

## Continuous Vulnerability Triage with VEX and Grype

An SBOM collected once at release time quickly goes stale as new CVEs are disclosed weeks later. Rather than rebuilding dormant containers purely to re-scan dependencies, feed stored CycloneDX SBOMs directly into an offline scanner such as **Grype** or **Trivy** on a nightly schedule:

1. **Match archived SBOM digests** against updated NVD, GitHub Advisory, and OSV feeds without touching production clusters.
2. **Suppress false positives with VEX statements** (`not_affected` with justification such as `vulnerable_code_not_in_execute_path`) attached alongside the image in OCI referrers.
3. **Block unverified promotions** by pairing admission signature checks with a policy requiring zero unmitigated `CRITICAL` CVEs younger than your SLA patch window.
