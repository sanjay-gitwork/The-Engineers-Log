# The Engineer's Log — Markdown-Powered Technology Publication

A production-ready technology blog and editorial publishing platform powered entirely by local `.md` files with YAML frontmatter—built with Next.js App Router, TypeScript, Tailwind CSS, Zod, unified/remark/rehype, Shiki, KaTeX, and Mermaid.

## Key Features

- **Markdown-First Publishing**: Write, organize, and publish articles directly as `.md` files in `content/articles/` with strict Zod frontmatter validation and automatic reading-time calculation.
- **Rich Technical Rendering**:
  - GitHub Flavored Markdown (tables, task lists, strikethrough, footnotes)
  - Shiki syntax highlighting with dual light/dark themes, language labels, copy-to-clipboard buttons, line numbers, and line highlighting (`{1,3-5}`)
  - KaTeX mathematical equations (inline `$...$` and block `$$...$$`)
  - Client-rendered Mermaid diagrams (` ```mermaid `) that adapt to light/dark mode
  - Embeddable responsive video & iframe support
- **Editorial Discovery**:
  - Instant full-text search on the homepage across titles, descriptions, article bodies, categories, and tags with matched term highlighting, Quick Topics, tag filter dropdown, reading-view filters (Latest, Quick Look, Deep Dive, Recently Updated), and infinite scroll
  - Dynamic `/category/[slug]` and `/tag/[slug]` archive routes (only showing categories with published articles)
  - Related articles, previous/next article navigation, sticky desktop Table of Contents, collapsible mobile TOC, and reading progress bar
- **Reader Utilities**:
  - Persistent light/dark theme toggle (`next-themes`)
  - Local-storage article bookmarks & recently viewed history (`/bookmarks`)
  - Copy link, heading anchor links, social sharing, and print-friendly article stylesheet
- **Technical SEO & Syndication**:
  - Dynamic Open Graph & Twitter/X metadata, canonical URLs, and JSON-LD (`WebSite`, `Organization`, `TechArticle`, `BreadcrumbList`)
  - Auto-generated `/rss.xml`, `/sitemap.xml`, and `/robots.txt`

## Project Structure

```text
content/
  articles/               # Markdown (.md) articles with YAML frontmatter
  authors/                # Author profile JSON files
public/
  images/                 # Optimized WebP article covers
scripts/
  generate-covers.mjs     # Generates editorial WebP cover images via sharp
  validate-content.mjs    # Validates frontmatter schemas and duplicate slugs
  check-links.mjs         # Validates internal Markdown links, images, and orphan articles
src/
  app/                    # Next.js App Router pages, RSS, Atom, JSON Feed, sitemap, robots
  components/             # UI, layout, search, and article reader components
  config/site.ts          # Centralized publication config & category descriptions
  lib/
    markdown/             # Frontmatter Zod schema, reading time, unified+Shiki pipeline
    search/               # Full-text search scoring & highlighting
    seo/                  # JSON-LD structured data builders
    storage/              # Local storage bookmarks & recently viewed state
  styles/                 # Global theme tokens, print styles, and editorial prose CSS
  types/                  # Strict TypeScript definitions
```

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (Optional)

Copy `.env.example` to `.env.local` if you want to customize the canonical site URL or analytics:

```bash
cp .env.example .env.local
```

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Canonical base URL for SEO, RSS, and sitemap | `http://localhost:3000` |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Optional Plausible Analytics domain | Unset |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional Google Analytics 4 measurement ID | Unset |

### 3. Run Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 4. Verify & Build for Production

```bash
npm run validate:content
npm run typecheck
npm run lint
npm run build
npm run start
```

---

## Authoring & Publishing Articles in Markdown

### Creating a New Article

1. Add a new `.md` file inside `content/articles/`, for example:

   `content/articles/distributed-rate-limiting.md`

2. Add YAML frontmatter at the top of the file:

```yaml
---
title: "Distributed Rate Limiting Patterns"
description: "Implementing token buckets and sliding windows with Redis and Lua scripts."
date: "2026-12-03"
updated: "2026-12-03"
author: "Sanjay Kumar"
category: "Engineering"
tags:
  - Distributed Systems
  - Redis
  - API Design
cover: "/images/api-design.webp"
coverAlt: "Distributed Rate Limiting diagram"
featured: false
readingTime: auto
---
```

3. Write your article body using standard Markdown, GFM tables, footnotes, `$math$`, ` ```mermaid ` diagrams, and fenced code blocks with optional titles and line highlights:

````markdown
```ts {2,5-7} title="src/lib/rate-limit.ts"
export function allowRequest(tokens: number): boolean {
  return tokens > 0;
}
```
````

### Publishing Workflow

- **Validation**: Run `npm run validate:content` and `npm run check:links` to verify frontmatter schemas, slug uniqueness, and internal Markdown links before committing the `.md` file.
- **Custom Slugs**: By default, the filename (`my-article.md` -> `/articles/my-article`) is used. You can override this by setting `slug: "custom-slug"` in frontmatter. Duplicate slugs are caught immediately at validation/build time.
- **Missing Cover Images**: If `cover` is omitted or points to a missing local file, the platform gracefully renders a typographic geometric fallback cover.
