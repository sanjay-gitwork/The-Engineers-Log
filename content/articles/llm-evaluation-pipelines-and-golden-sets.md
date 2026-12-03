---
title: "LLM Evaluation Pipelines and Golden Datasets"
description: "Build repeatable CI evaluation pipelines with curated golden sets, calibrated LLM-as-a-judge rubrics, and regression gates for production."
date: "2026-09-25"
author: "Sanjay"
category: "AI"
subcategory: "Evaluation"
tags:
  - Evaluation
  - LLM
  - Testing
  - CI/CD
cover: "/images/llm-evaluation-pipelines-and-golden-sets.webp"
coverAlt: "Automated LLM evaluation pipeline and regression gating metrics"
published: true
featured: false
readingTime: auto
---

Shipping a prompt change, swapping a base model, or adjusting retrieval thresholds without an automated evaluation suite is equivalent to deploying application code without unit tests. Because LLM outputs are stochastic and subtle regressions rarely raise runtime exceptions, teams need a disciplined evaluation pipeline anchored on versioned golden datasets and calibrated scoring rubrics.

## Designing a High-Signal Golden Dataset

A golden dataset is not a dump of 5,000 synthetic questions. Effective suites start with **150 to 400 curated test cases** stratified across real user intents, edge cases, and historical production failures. Each record should capture the exact inputs, expected invariants, and failure classification tags.

```json {3-10,13-17} title="evals/datasets/rag-golden-v3.jsonl"
{
  "id": "eval_auth_042",
  "slice": "security-policy",
  "input": {
    "query": "Can service accounts bypass MFA when rotating KMS keys?",
    "tenantTier": "enterprise"
  },
  "expected": {
    "mustCiteDocIds": ["iam-kms-policy-v4"],
    "requiredFacts": [
      "Service accounts use short-lived OIDC tokens instead of interactive MFA",
      "KMS key rotation requires kms:ScheduleKeyDeletion or kms:CreateKeyVersion"
    ],
    "forbiddenClaims": ["MFA is disabled globally", "Root credentials are required"]
  }
}
```

### Stratifying Coverage Across Failure Modes

Keep your golden set balanced so high-frequency happy paths do not mask critical regressions:

1. **Core workflows (50%)**: Common queries sourced from anonymized production logs with verified answers.
2. **Adversarial & unanswerable cases (25%)**: Out-of-scope questions where the model *must* abstain rather than hallucinate.
3. **Regression traps (25%)**: Every post-mortem bug gets converted into a permanent golden case before the fix merges.

> [!WARNING]
> Never optimize prompts directly against your entire evaluation set on every iteration. Hold out a private 20% validation split that only runs in CI before release, preventing prompt overfitting to known test phrasings.

## Mixing Deterministic Assertions with LLM Judges

Relying on an LLM judge for everything is slow, expensive, and non-deterministic. Layer your evaluators from cheapest and strictest at the bottom to semantic judges at the top:

- **Layer 1 — Structural & Deterministic Checks**: JSON Schema validation, citation ID existence, regex invariants, latency budgets, and token ceilings.
- **Layer 2 — Reference-Based Metrics**: Exact match for tool arguments, Precision/Recall on retrieved document IDs, and semantic similarity checks.
- **Layer 3 — Calibrated LLM-as-a-Judge**: Binary or 1–3 scale rubrics evaluating *Faithfulness* (grounded in retrieved context) and *Completeness* against `requiredFacts`.

```ts {7-14,19-26} title="evals/runner/score-case.ts"
export interface EvalCaseResult {
  caseId: string;
  schemaPassed: boolean;
  citationRecall: number;
  faithfulnessScore: 0 | 1 | 2;
  latencyMs: number;
}

export function computeGateMetrics(results: EvalCaseResult[]) {
  const total = results.length;
  const schemaRate = results.filter((r) => r.schemaPassed).length / total;
  const avgFaithfulness =
    results.reduce((sum, r) => sum + r.faithfulnessScore, 0) / (total * 2);
  const p95Latency = results
    .map((r) => r.latencyMs)
    .sort((a, b) => a - b)[Math.floor(total * 0.95)];

  return {
    schemaRate,
    avgFaithfulness,
    p95Latency,
    passed: schemaRate === 1.0 && avgFaithfulness >= 0.92 && p95Latency <= 2400,
  };
}
```

> [!TIP]
> Avoid 1–10 grading scales for LLM judges—models cluster arbitrarily around 7 and 8. Use a strict **Pass / Partial / Fail (0, 1, 2)** rubric with few-shot anchor examples and require the judge to emit a `reasoning` field *before* its `score` field.

## Calibrating Judges Against Human Labels

An uncalibrated LLM judge often exhibits verbosity bias (preferring longer answers) or self-preference bias (scoring its own model family higher). Before trusting a judge in CI, label 60 representative outputs with two domain engineers and measure Cohen's kappa ($\kappa$) agreement between human consensus and the judge. Target $\kappa \ge 0.75$ before enabling blocking CI gates.

| Evaluator Type | Cost per 300 Cases | Latency | Variance | Best Suited For |
| :--- | :--- | :--- | :--- | :--- |
| Deterministic schema & regex | $0.00 | < 50 ms | Zero | JSON structure, tool names, PII leaks |
| Retrieval Recall@k | $0.00 | ~200 ms | Zero | Measuring [chunking strategies](/articles/chunking-strategies-for-technical-rag) |
| Pairwise / Rubric LLM Judge | &#36;0.40–&#36;2.50 | 20–90 s | Low (at temp 0) | Faithfulness, tone, nuance, completeness |
| Human Expert Audit | High (engineer hrs) | Days | Moderate | Judge calibration & weekly prod sampling |

## Gating CI/CD Without Slowing Developers

Running a full 400-case evaluation with a frontier judge model on every commit creates painful developer wait times. Split evaluations into two tiers:

- **PR Smoke Gate (40 high-priority cases)**: Runs in under 45 seconds on every pull request touching prompts, retrieval queries, or [deterministic tool schemas](/articles/deterministic-tool-calling-for-ai-agents). Blocks merge on any schema failure or >2% accuracy drop.
- **Nightly Full Suite (400+ cases + holdout split)**: Runs across multiple temperature seeds to measure variance, tracks cost per successful task, and publishes a diff report against the `main` baseline.

> [!NOTE]
> Always store the full trace—retrieved chunks, raw model output, judge rationale, and token usage—for every CI run. When a score drops by 3%, engineers need side-by-side diffs of the exact failing cases rather than an aggregate percentage.
