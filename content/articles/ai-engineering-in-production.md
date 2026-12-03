---
title: "Artificial Intelligence Engineering in Production"
description: "Designing reliable LLM systems with hybrid retrieval, structured outputs, deterministic evaluations, and latency budgets."
date: "2026-11-20"
author: "Sanjay"
category: "AI"
subcategory: "Systems"
tags:
  - AI Engineering
  - LLM
  - RAG
  - Evaluation
cover: "/images/ai-engineering.webp"
coverAlt: "Artificial Intelligence Engineering editorial cover"
published: true
featured: false
readingTime: auto
---

Moving an LLM prototype from a notebook to production is primarily a **systems engineering** problem. Prompt phrasing matters far less than retrieval precision, schema enforcement, observability, and automated regression testing.

## Hybrid Retrieval Over Naive Vector Search

Dense embeddings excel at semantic similarity, while lexical BM25 search excels at exact identifiers, error codes, and function names. Production RAG pipelines combine both using **Reciprocal Rank Fusion (RRF)**:

$$
\text{RRF}(d) = \sum_{r \in R} \frac{1}{k + r(d)}
$$

Where $r(d)$ is the rank of document $d$ in retriever $r$ and $k = 60$ dampens outlier rankings.

```mermaid
flowchart LR
  Query["User Query"] --> Dense["Vector Search"]
  Query --> Lexical["BM25 Keyword Search"]
  Dense --> RRF["Reciprocal Rank Fusion"]
  Lexical --> RRF
  RRF --> Rerank["Cross-Encoder Reranker"]
  Rerank --> Context["Grounded Prompt Context"]
```

## Enforce Structured Outputs at the Boundary

Never parse free-form prose with brittle regular expressions when downstream code consumes the result. Constrain model responses to JSON schemas validated with Zod.

```ts {3-9,13-15} title="src/lib/ai/extract-summary.ts"
import { z } from "zod";

export const TechnicalSummarySchema = z.object({
  headline: z.string().max(120),
  confidence: z.number().min(0).max(1),
  citations: z.array(z.string().url()).min(1),
  actionItems: z.array(z.string()),
});

export type TechnicalSummary = z.infer<typeof TechnicalSummarySchema>;

export function validateModelPayload(rawJson: string): TechnicalSummary {
  const parsed: unknown = JSON.parse(rawJson);
  return TechnicalSummarySchema.parse(parsed);
}
```

## Build an Evaluation Harness Before Tuning Prompts

Every prompt or model upgrade should pass a curated golden dataset measuring:

- **Groundedness**: Are all factual claims supported by retrieved context?
- **Schema Compliance**: Does 100% of output parse cleanly without retries?
- **P95 Latency**: Does time-to-first-token stay within interactive budgets? (For inference-layer tuning, see [Quantization and KV Cache Serving at Scale](/articles/quantization-and-kv-cache-serving).)
- **Unit Cost**: Token consumption per successful task completion.

> Without a repeatable evaluation suite, every prompt edit is guesswork. Treat evaluation datasets with the same rigor as unit and integration tests.
