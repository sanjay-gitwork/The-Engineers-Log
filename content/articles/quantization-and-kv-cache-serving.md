---
title: "Quantization and KV Cache Serving at Scale"
description: "Optimize LLM inference throughput and tail latency with AWQ/FP8 quantization, PagedAttention KV cache sizing, and continuous batching."
date: "2026-09-19"
author: "Sanjay"
category: "AI"
subcategory: "Inference"
tags:
  - Inference
  - Quantization
  - vLLM
  - GPU
cover: "/images/quantization-and-kv-cache-serving.webp"
coverAlt: "GPU VRAM partitioning for quantized model weights and PagedAttention KV cache"
published: true
featured: false
readingTime: auto
---

Serving large language models in production is fundamentally a **memory bandwidth and VRAM capacity** problem rather than a raw FLOPS problem. During autoregressive decoding, generating each output token requires reading the entire model's weights plus the accumulated Key-Value (KV) cache from GPU HBM. Understanding how weight quantization interacts with KV cache allocation determines whether a cluster hits its P95 time-per-output-token (TPOT) SLO or collapses under concurrent long-context traffic.

## Memory Math: Weights vs. KV Cache

Before choosing a GPU SKU or tensor-parallelism degree, calculate both static weight memory and dynamic per-request KV cache footprint. For a Llama-style transformer using Grouped-Query Attention (GQA), each token in context consumes:

$$\text{KV Bytes/Token} = 2 \times n_{\text{layers}} \times n_{\text{kv\_heads}} \times d_{\text{head}} \times \text{bytes\_per\_elem}$$

For a 70B model (80 layers, 8 KV heads, 128 head dim) at FP16 (2 bytes), every single context token consumes **320 KB** of VRAM. At an average sequence length of 8,192 tokens, each concurrent request requires **2.5 GB** solely for its KV cache—before counting weights or activations.

> [!WARNING]
> Naively allocating contiguous max-length KV buffers (`max_model_len=32768`) wastes up to 70% of GPU memory on internal fragmentation. Always use a serving engine with **PagedAttention** (such as vLLM or TensorRT-LLM) so KV blocks allocate on demand in non-contiguous 16-token pages.

## Choosing a Weight and KV Quantization Format

Quantization compresses weights from 16-bit floating point down to 8-bit or 4-bit representations, cutting memory footprint and accelerating memory-bound decode steps.

| Format | Weight Precision | Activation Precision | Typical Perplexity Impact | Best Hardware Fit |
| :--- | :--- | :--- | :--- | :--- |
| BF16 | 16-bit | 16-bit | Baseline (0.0%) | Baseline reference / high-margin tasks |
| FP8 (W8A8) | 8-bit float | 8-bit float | Negligible (< 0.2%) | NVIDIA H100 / L40S (native FP8 Tensor Cores) |
| AWQ (W4A16) | 4-bit int | 16-bit float | Low (~0.4–0.8%) | A100 / A10G / L4 (memory-bound decode) |
| FP8 KV Cache | — | 8-bit KV tensors | Very low (< 0.3%) | Long-context RAG & high concurrency |

### Trade-Offs Between AWQ and FP8

- **Use FP8 (W8A8)** on Hopper/Ada GPUs when workloads combine long prefill prompts (such as 12k-token RAG contexts) with moderate batch sizes; native FP8 GEMMs speed up compute-bound prefill as well as decode.
- **Use AWQ (W4A16)** on Ampere GPUs (A100/A10G) or when fitting a 70B model onto fewer GPUs (e.g., 2x 80GB A100s instead of 4x), freeing massive VRAM headroom for concurrent KV cache blocks.

```yaml {5-12,15-19} title="deploy/vllm/serving-config.yaml"
model: "meta-llama/Llama-3.3-70B-Instruct"
tensor_parallel_size: 2
dtype: "bfloat16"
quantization: "fp8"
kv_cache_dtype: "fp8"
gpu_memory_utilization: 0.90
max_model_len: 16384
max_num_seqs: 128
max_num_batched_tokens: 8192
enable_prefix_caching: true
enable_chunked_prefill: true
```

## Continuous Batching, Chunked Prefill, and Prefix Caching

Three runtime optimizations turn raw quantized weights into predictable tail latency:

1. **Continuous (Iteration-Level) Batching**: Completed requests leave the batch at the exact decode step they emit EOS, immediately freeing KV slots for queued requests instead of waiting for the longest sequence in a static batch.
2. **Chunked Prefill**: A single 16k-token prompt can stall active decode requests for 400+ ms if processed in one monolithic pass. Chunked prefill caps `max_num_batched_tokens` (e.g., 4096–8192) and interleaves prefill slices with active decode steps, protecting P95 inter-token latency.
3. **Automatic Prefix Caching (APC)**: In RAG and agent loops where every request shares a 2,500-token system prompt and tool definitions, APC hashes KV blocks by token prefix and reuses them across requests—cutting time-to-first-token (TTFT) by 40–65%.

> [!TIP]
> Never evaluate quantized models purely on generic perplexity benchmarks. Run your domain accuracy and JSON schema compliance checks from [LLM evaluation pipelines and golden datasets](/articles/llm-evaluation-pipelines-and-golden-sets) against the quantized endpoint—4-bit quantization disproportionately degrades strict tool-calling and multi-step arithmetic before general prose quality drops.

## Capacity Planning Checklist

- Benchmark under realistic **prefill-to-decode ratios** (e.g., 4,000 input / 350 output tokens for RAG, vs. 800 input / 1,200 output for code generation).
- Monitor `vllm:gpu_cache_usage_perc` and `vllm:num_requests_waiting` in your [OpenTelemetry SLO dashboards](/articles/opentelemetry-tracing-and-slo-dashboards) to trigger horizontal pod autoscaling before KV cache saturation forces request preemption.
- Reserve 10% VRAM (`gpu_memory_utilization: 0.90`) for CUDA graph capture and PyTorch temporary workspace buffers to avoid out-of-memory crashes during burst traffic.

> [!NOTE]
> Tensor parallelism cuts per-request latency across NVLink-connected GPUs, whereas data-parallel replicas scale total throughput linearly without inter-GPU all-reduce overhead. Prefer the smallest `tensor_parallel_size` that fits your weights plus target KV cache concurrency.
