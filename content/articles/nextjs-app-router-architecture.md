---
title: "Next.js App Router Architecture in Production"
description: "How to structure Server Components, static generation, metadata APIs, and caching layers in modern Next.js applications."
date: "2026-11-24"
updated: "2026-12-02"
author: "Sanjay"
category: "Web"
subcategory: "Frameworks"
tags:
  - Next.js
  - React
  - Architecture
  - SEO
cover: "/images/nextjs-architecture.webp"
coverAlt: "Next.js App Router Architecture editorial cover"
published: true
featured: true
readingTime: auto
series:
  name: "Modern Web Systems"
  part: 2
---

The Next.js App Router shifts React from a client-first UI library to a full-stack component architecture. Designing a clean application requires understanding how **Server Components**, **route segment static generation**, and **Client islands** compose cleanly.

## Server Components by Default

> [!NOTE]
> Wrapping content loaders with `React.cache()` ensures `generateMetadata`, OG image generators, and page renders share parsed data within the same request pass.

In the `app/` directory, every component is a React Server Component unless marked with `"use client"`. For a content platform, this means:

- File-system reads (`fs.readFileSync`) happen directly in server modules.
- Shiki syntax highlighting runs once during static build, shipping **zero highlighter JavaScript** to the browser.
- Metadata (`generateMetadata`) and structured JSON-LD are emitted cleanly in the initial HTML document.

```mermaid
sequenceDiagram
  participant Build as Next.js Build
  participant Content as Markdown Layer
  participant Shiki as Shiki Highlighter
  participant CDN as Static Output

  Build->>Content: Discover content/articles/*.md
  Content->>Content: Parse & Validate Zod Frontmatter
  Content->>Shiki: Highlight Fenced Code Blocks
  Shiki-->>Build: Dual-Theme HTML Output
  Build->>CDN: Emit Static HTML + RSC Payload
```

## Static Params for Dynamic Routes

Always export `generateStaticParams` for slug-based routes like `/articles/[slug]`, `/category/[slug]`, and `/tag/[slug]`.

```tsx {5-8} title="src/app/articles/[slug]/page.tsx"
import { getAllArticles, getArticleBySlug } from "@/lib/markdown/content";

export async function generateStaticParams() {
  const articles = getAllArticles();
  return articles.map((article) => ({
    slug: article.slug,
  }));
}
```

## Isolating Client Interactivity

Push `"use client"` as far down the component tree as possible. In an article reader page:

1. **Server**: Article title, metadata, cover image, prose HTML, related articles, and JSON-LD.
2. **Client Leaf**: Reading progress bar, bookmark button, code copy button, and interactive search modal.

```tsx {1,9-13} title="src/components/articles/copy-button.tsx"
"use client";

import { useState } from "react";

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return <button onClick={onCopy}>{copied ? "Copied" : "Copy Link"}</button>;
}
```

## Technical SEO Built Into the Router

Next.js natively supports file-based metadata conventions:

- `src/app/sitemap.ts` emits `/sitemap.xml` dynamically from your Markdown catalog.
- `src/app/robots.ts` generates `/robots.txt` pointing crawlers to the sitemap.
- `src/app/rss.xml/route.ts` serves standards-compliant RSS 2.0 XML for feed readers[^1].

[^1]: Using `React.cache()` around your Markdown loader ensures that `generateMetadata` and the page component share parsed results within a single render pass without reading disk twice.
