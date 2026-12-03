---
title: "Choosing and Benchmarking Embedding Models"
description: "Evaluate dense and sparse embedding models using MTEB baselines, domain recall@k, Matryoshka truncation, and HNSW memory trade-offs."
date: "2026-09-16"
author: "Sanjay"
category: "AI"
subcategory: "Embeddings"
tags:
  - Embeddings
  - Vector Search
  - Benchmarking
  - RAG
cover: "/images/choosing-and-benchmarking-embedding-models.webp"
coverAlt: "Embedding model evaluation comparing recall@k, latency, and HNSW vector memory"
published: true
featured: false
readingTime: auto
---

Picking an embedding model by sorting the public MTEB leaderboard by overall average score is a reliable way to overpay for storage and still miss exact domain matches. Public leaderboards blend classification, clustering, and short-sentence similarity tasks that rarely mirror production RAG queries over proprietary codebases, support tickets, or compliance documents. Choosing the right encoder requires benchmarking **domain Recall@k**, **tail query latency**, and **HNSW index memory footprint** together.

## Why MTEB Scores Mislead Production Teams

Three gaps separate leaderboard ranks from real-world retrieval performance:

- **Query-document asymmetry**: Production users type 6-word fragments (`kubernetes pod eviction grace period`) against 400-token technical sections. Models trained on symmetric sentence pairs underperform asymmetric retrieval encoders.
- **Exact lexical identifiers**: Dense embeddings compress semantics into a fixed vector and notoriously blur part numbers, UUID prefixes, and error codes (`ERR_SSL_VERSION_OR_CIPHER_MISMATCH`).
- **Context length truncation**: Many older open-weight models silently truncate inputs past 512 tokens, dropping the bottom half of your chunks without raising an error.

> [!WARNING]
> Always check the exact `max_seq_length` and required instruction prefixes (`"query: "` vs `"passage: "`) in a model's tokenizer config. Omitting asymmetric prefixes can drop Recall@10 by 8–15 percentage points on BGE and E5 model families.

## Running a Domain Benchmark Harness

Before migrating an index, sample 200–300 real query-to-relevant-chunk pairs from your corpus and measure `Recall@10` and `nDCG@10` across candidate models on identical chunks produced by your [chunking strategy](/articles/chunking-strategies-for-technical-rag).

```python {5-13,20-29} title="scripts/eval_embeddings.py"
import math
import time
import numpy as np

def recall_and_ndcg_at_k(
    ranked_doc_ids: list[str],
    relevant_ids: set[str],
    k: int = 10,
) -> tuple[float, float]:
    top_k = ranked_doc_ids[:k]
    hits = sum(1 for doc_id in top_k if doc_id in relevant_ids)
    recall = hits / max(len(relevant_ids), 1)

    dcg = sum(
        1.0 / math.log2(idx + 2)
        for idx, doc_id in enumerate(top_k)
        if doc_id in relevant_ids
    )
    ideal_hits = min(len(relevant_ids), k)
    idcg = sum(1.0 / math.log2(idx + 2) for idx in range(ideal_hits))
    return recall, (dcg / idcg if idcg > 0 else 0.0)

def benchmark_model(embed_fn, queries: list[str], corpus_vecs: np.ndarray, corpus_ids: list[str], ground_truth: list[set[str]]):
    recalls, ndcgs, latencies = [], [], []
    for query, rel_ids in zip(queries, ground_truth):
        t0 = time.perf_counter()
        q_vec = embed_fn(query)
        latencies.append((time.perf_counter() - t0) * 1000)

        scores = corpus_vecs @ q_vec  # Assumes L2-normalized vectors
        top_indices = np.argsort(-scores)[:10]
        ranked_ids = [corpus_ids[i] for i in top_indices]
        r, n = recall_and_ndcg_at_k(ranked_ids, rel_ids, k=10)
        recalls.append(r)
        ndcgs.append(n)

    return {
        "recall@10": float(np.mean(recalls)),
        "ndcg@10": float(np.mean(ndcgs)),
        "p95_query_ms": float(np.percentile(latencies, 95)),
    }
```

## Matryoshka Dimensions and Vector Quantization

Storing 10 million vectors at 3,072 float32 dimensions consumes roughly **123 GB** of raw vector data—and closer to **180 GB** of RAM once HNSW graph edges are included. Modern **Matryoshka Representation Learning (MRL)** models concentrate the most important semantic variance in the leading dimensions, allowing you to slice vectors down to 512 or 256 dimensions after inference (followed by L2 renormalization).

| Representation | Dimensions | Precision | RAM per 10M Vectors (with HNSW) | Typical Recall@10 Retention |
| :--- | :--- | :--- | :--- | :--- |
| Full float32 | 1536 | 4 bytes | ~90 GB | 100% (baseline) |
| MRL truncated float32 | 512 | 4 bytes | ~32 GB | 97–99% |
| Scalar quantized (int8) | 1536 | 1 byte | ~26 GB | 98–99% |
| MRL 512 + Binary/PQ + Rescore | 512 | 1 bit / PQ | ~4–6 GB | 95–98% (with float32 rescore) |

> [!TIP]
> Pair **binary or int8 quantization** in HNSW for fast first-stage candidate retrieval (`top_k = 100`), then rescore those 100 candidates using full float32 vectors fetched from NVMe disk. You get ~90% RAM savings with virtually zero recall loss.

## Dense vs. Hybrid Sparse-Dense Trade-Offs

Even the strongest dense encoder struggles with exact alphanumeric tokens like `CVE-2026-4102` or Kubernetes flag `--kubelet-preferred-address-types`. Rather than chasing a 3x larger dense model for a 1% gain, combine a fast 512-dim dense model with **BM25** or a learned sparse encoder (SPLADE / BGE-M3 sparse weights) via Reciprocal Rank Fusion as detailed in [AI engineering in production](/articles/ai-engineering-in-production).

### Model Selection Checklist

1. **Latency budget**: Keep single-query embedding under 15 ms P95 (self-hosted on L4/A10G via ONNX/TensorRT or low-latency regional API) so retrieval stays well inside interactive chat budgets.
2. **Multilingual vs. English-only**: If your corpus is strictly English code and docs, compact English specialists often outperform massive multilingual models at half the VRAM.
3. **Re-indexing cost**: Budget for full corpus backfill whenever switching embedding models—vectors from different models or truncations are never compatible in the same vector space.

> [!NOTE]
> Always L2-normalize vectors before indexing if you truncate Matryoshka dimensions; unnormalized slices distort dot-product rankings in favor of high-magnitude outliers.
