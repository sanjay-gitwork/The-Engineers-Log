---
title: "Deterministic Tool Calling for AI Agents"
description: "Design reliable agent tool loops using JSON schema constraints, idempotency keys, bounded retries, and state machines in production."
date: "2026-09-22"
author: "Sanjay"
category: "AI"
subcategory: "Agents"
tags:
  - Agents
  - Tool Calling
  - Reliability
  - TypeScript
cover: "/images/deterministic-tool-calling-for-ai-agents.webp"
coverAlt: "Deterministic state machine and schema-constrained tool calling for AI agents"
published: true
featured: false
readingTime: auto
---

Autonomous agents rarely fail because the underlying language model cannot reason—they fail at the boundary where probabilistic text generation meets deterministic side-effectful APIs. Without strict schema enforcement, bounded execution loops, and idempotent tool handlers, a single malformed argument or transient 503 response can spiral into duplicate mutations or runaway token spend.

## Constrain Tool Arguments with Strict Schemas

Never rely on prompt instructions alone ("please output valid JSON matching...") when invoking backend tools. Use provider-native **structured outputs** (`strict: true` JSON Schema decoding via constrained grammar sampling) and re-validate every payload at the runtime boundary with Zod.

```ts {4-10,16-23} title="src/agents/tools/refund-tool.ts"
import { z } from "zod";

export const IssueRefundArgs = z.object({
  orderId: z.string().regex(/^ord_[a-zA-Z0-9]{12}$/),
  amountCents: z.number().int().positive().max(500_000),
  reason: z.enum(["damaged", "duplicate_charge", "customer_request"]),
  idempotencyKey: z.string().uuid(),
});

export type IssueRefundInput = z.infer<typeof IssueRefundArgs>;

export async function executeIssueRefund(
  rawArgs: unknown,
  ctx: { actorId: string; traceId: string },
) {
  const parsed = IssueRefundArgs.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      ok: false,
      retryable: true,
      error: `Schema validation failed: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    };
  }
  return paymentGateway.refund({ ...parsed.data, requestedBy: ctx.actorId });
}
```

Notice two intentional safeguards in `IssueRefundArgs`:

- **Bounded domains**: `amountCents` has a hard `.max(500_000)` ceiling at the code layer so a hallucinated extra zero never passes validation.
- **Structured error feedback**: Returning `retryable: true` with concise validation messages allows the model to self-correct on the next turn without exposing stack traces.

> [!WARNING]
> Treat every tool call returned by an LLM as untrusted user input. Never pass model-generated SQL, file paths, or shell strings directly to execution engines—enforce allowlisted enums and parameterized queries.

## Wrap Agent Loops in an Explicit State Machine

Unbounded `while (!done)` loops are a common source of infinite tool-calling bills when two tools contradict each other or a downstream service degrades. Model the agent loop as a finite state machine with explicit step budgets, per-tool rate limits, and human-approval checkpoints for irreversible mutations.

```ts {3-6,12-22} title="src/agents/runtime/agent-loop.ts"
type LoopConfig = {
  maxSteps: number;
  maxConsecutiveErrors: number;
  requireApprovalFor: Set<string>;
};

export async function runAgentLoop(
  initialMessages: Message[],
  config: LoopConfig,
) {
  let steps = 0;
  let consecutiveErrors = 0;

  while (steps < config.maxSteps) {
    steps += 1;
    const response = await model.generate({ messages: initialMessages });

    if (!response.toolCall) {
      return { status: "completed", output: response.text, steps };
    }

    if (config.requireApprovalFor.has(response.toolCall.name)) {
      return { status: "awaiting_approval", pendingTool: response.toolCall, steps };
    }

    const result = await dispatchTool(response.toolCall);
    consecutiveErrors = result.ok ? 0 : consecutiveErrors + 1;
    if (consecutiveErrors >= config.maxConsecutiveErrors) {
      return { status: "aborted_circuit_open", lastError: result.error, steps };
    }

    initialMessages.push(response.raw, { role: "tool", content: JSON.stringify(result) });
  }

  return { status: "max_steps_exceeded", steps };
}
```

## Enforce Idempotency and Policy Gates

When an agent retries after a network timeout or replays from a checkpoint, mutating tools must not execute twice. Inject deterministic idempotency keys derived from `(workflowRunId, stepIndex, toolName)` inside the orchestrator rather than trusting the model to invent a fresh UUID on retries.

| Safeguard | Failure Mode Prevented | Implementation Layer |
| :--- | :--- | :--- |
| Constrained JSON decoding | Malformed syntax, missing keys | Inference / Provider API |
| Zod bounds & regex checks | Out-of-range amounts, injection | Tool execution boundary |
| Step & error circuit breakers | Infinite tool loops, runaway cost | Agent runtime loop |
| Deterministic idempotency keys | Duplicate writes on timeout retry | Orchestrator + Downstream API |
| Approval state suspension | Unchecked destructive mutations | State machine + AuthZ policy |

> [!TIP]
> Keep tool surfaces narrow and composable. Providing 8 focused tools with clear parameter descriptions consistently outperforms exposing 45 overlapping REST endpoints, reducing tool-selection ambiguity and prompt token bloat.

## Testing Agent Determinism Before Release

Because agent trajectories branch based on tool responses, test your agent loop against deterministic mocked tool environments before hitting live staging APIs:

1. **Replay fixtures**: Record real tool outputs and assert that the agent selects the exact expected sequence of tool calls.
2. **Fault injection**: Simulate `429 Too Many Requests`, partial timeouts, and schema errors to verify circuit breakers open cleanly.
3. **Regression gating**: Integrate trajectory assertions into your CI suite as described in [LLM evaluation pipelines and golden datasets](/articles/llm-evaluation-pipelines-and-golden-sets) and [AI engineering in production](/articles/ai-engineering-in-production).

> [!NOTE]
> Log the `toolCallId`, validated argument hash, execution latency, and policy decision on every turn—replayable execution traces are essential when debugging multi-step agent incidents.
