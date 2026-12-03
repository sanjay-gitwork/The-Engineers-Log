---
title: "Incremental Parsing and Bytecode Compilers"
description: "Design red-green syntax trees, error-recovering parsers, register-based bytecode VMs, and inline caches for responsive IDEs and fast language runtimes."
date: "2026-06-01"
author: "Sanjay"
category: "Systems"
subcategory: "Compilers"
tags:
  - Compilers
  - Parsing
  - Bytecode
  - Language Design
cover: "/images/incremental-parsing-and-bytecode-compilers.webp"
coverAlt: "Incremental red-green concrete syntax tree feeding a register-based bytecode compiler"
published: true
featured: false
readingTime: auto
---

Modern language tooling demands two contradictory things from a compiler frontend: sub-10ms keystroke responsiveness inside an IDE—even when the source file is half-typed and syntactically broken—and compact, high-throughput bytecode generation for execution. Traditional batch ASTs fail the first requirement; tree-walking interpreters fail the second.

## Concrete Syntax Trees and Error Recovery

A classic batch compiler discards whitespace, comments, and malformed tokens during lexing, producing a lossy Abstract Syntax Tree (AST). That design breaks formatters, refactoring engines, and Language Server Protocol (LSP) diagnostics the moment a user deletes a closing brace.

Production IDE frontends (Roslyn, `rust-analyzer`, TypeScript) build a **lossless Concrete Syntax Tree (CST)** instead:

- **Every byte is preserved**: Trivia (whitespace, comments) and error nodes live inside the tree, so concatenating leaf tokens reconstructs the exact original source buffer.
- **Synchronized error recovery**: When the parser encounters an unexpected token, it wraps skipped tokens in an `ERROR` node and synchronizes on structural recovery tokens (`;`, `}`, `fn`, `class`) rather than aborting at the first error.

### Red-Green Trees for Cheap Incremental Edits

Re-allocating parent pointers across a 50,000-line file on every keystroke destroys editor responsiveness. **Red-Green trees** split the CST into two layers:

| Layer | Mutability | Stores Parent Pointers? | Sharing & Lifetime |
| :--- | :--- | :--- | :--- |
| **Green Tree** | Immutable, bottom-up | No (relative widths only) | Interned & shared across edits via structural sharing |
| **Red Tree** | Ephemeral facade | Yes (computed on demand) | Tracks absolute byte offsets lazily during traversal |

Because Green nodes store relative text lengths instead of absolute byte offsets, editing line 900 invalidates only the ancestor spine along that single branch—reusing 99% of unchanged Green subtrees from the prior snapshot.

```rust {4-12} title="src/syntax/green_node.rs"
#[derive(Clone, Eq, PartialEq, Hash)]
pub struct GreenNode {
    pub kind: SyntaxKind,
    pub text_len: u32, // Relative width enables structural sharing across edits
    pub children: Arc<[GreenElement]>,
}

pub fn replace_child(parent: &GreenNode, idx: usize, new_child: GreenElement) -> GreenNode {
    let mut next = parent.children.to_vec();
    next[idx] = new_child;
    let total_len = next.iter().map(|c| c.text_len()).sum();
    GreenNode { kind: parent.kind, text_len: total_len, children: next.into() }
}
```

> [!TIP]
> Pair Red-Green CSTs with query memoization (like Salsa): hash the input CST nodes of each top-level function so editing inside `foo()` never re-typechecks unrelated `bar()`.

## Stack-Based vs. Register-Based Bytecode VMs

Once semantic analysis succeeds, lowering to bytecode bridges the gap between slow AST interpretation and heavy native JIT compilation:

- **Stack VMs (JVM, CPython, WebAssembly)**: Emit compact 1-byte opcodes with implicit operand pops/pushes (`LOAD_LOCAL 0`, `LOAD_LOCAL 1`, `ADD`). Code generation is trivial, though tight loops execute more dispatch instructions.
- **Register VMs (LuaJIT, V8 Ignition, Dalvik)**: Encode explicit virtual register indices (`ADD r2, r0, r1`). Fewer total instructions are dispatched per operation—reducing branch mispredictions in the interpreter loop—at the expense of slightly larger bytecode instructions and simple register allocation during lowering.

```c {4-12} title="src/vm/dispatch.c"
// Computed-goto threaded dispatch avoids single-switch branch prediction bottleneck
static const void *dispatch_table[] = { &&OP_LOADK, &&OP_ADD, &&OP_RETURN };
#define DISPATCH() goto *dispatch_table[GET_OP(*ip++)]

DISPATCH();
OP_LOADK:
    regs[GET_A(inst)] = constants[GET_Bx(inst)];
    DISPATCH();
OP_ADD:
    regs[GET_A(inst)] = regs[GET_B(inst)] + regs[GET_C(inst)];
    DISPATCH();
OP_RETURN:
    return regs[GET_A(inst)];
```

> [!NOTE]
> Replacing a single `while (true) { switch (*ip++) }` with computed `goto` (`&&LABEL` in GCC/Clang) gives each bytecode opcode its own indirect branch predictor slot, often improving interpreter throughput by 20–35%.

## Speeding Up Dynamic Dispatch with Inline Caches

For dynamically typed languages, naive hash-table property lookups (`obj["x"]`) inside an interpreter loop dwarf actual arithmetic cost. **Monomorphic and Polymorphic Inline Caches (ICs)** attach a tiny hidden-class/shape check right at the bytecode call site:

1. **Uninitialized**: First execution resolves the property offset via slow lookup and caches `(shape_id, slot_offset)` in the call-site feedback vector.
2. **Monomorphic hit**: Subsequent executions compare `obj->shape_id == cached_shape`; on match, they read `obj->slots[cached_offset]` in two memory loads.
3. **Polymorphic / Megamorphic fallback**: If 2–4 distinct shapes appear, store a tiny linear probe table; beyond that threshold, transition to a shared megamorphic stub cache to avoid unbounded code growth.

### Architectural Trade-Offs

- **Bytecode compactness vs. runtime memory**: Storing per-call-site IC feedback vectors and debug source maps consumes substantial heap memory—keep bytecode and metadata slabs separated from transient compiler arenas (see [memory fragmentation strategies](/articles/arenas-jemalloc-and-memory-fragmentation)).
- **Baseline interpreter vs. tiered JIT**: Start with a fast register bytecode VM plus inline caches before adding a JIT compiler; clean [RFC design boundaries](/articles/rfc-processes-and-open-source-maintainership) around bytecode IR stability let your VM evolve without breaking serialized module caches.
