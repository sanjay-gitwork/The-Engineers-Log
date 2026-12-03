import test from "node:test";
import assert from "node:assert/strict";
import { slugify } from "../src/lib/slugify.ts";
import { calculateReadingTime } from "../src/lib/markdown/reading-time.ts";
import { articleFrontmatterSchema } from "../src/lib/markdown/schema.ts";
import { searchArticles, splitHighlightParts } from "../src/lib/search/search-engine.ts";
import {
  buildHomeFeedUrl,
  getViewCounts,
  isValidViewFilter,
  parseHomeFeedSearchParams,
} from "../src/lib/feed-views.ts";
import { renderMarkdownToHtml } from "../src/lib/markdown/processor.ts";

test("slugify normalizes ampersands, spaces, and punctuation", () => {
  assert.equal(slugify("DevOps & Cloud"), "devops-and-cloud");
  assert.equal(slugify("  Next.js App Router! "), "next-js-app-router");
});

test("calculateReadingTime counts prose and code blocks and honors overrides", () => {
  const sample = `
Hello world this is a short engineering essay with prose words.

\`\`\`ts
const a = 1;
const b = 2;
\`\`\`
`;
  const auto = calculateReadingTime(sample, "auto");
  assert.equal(auto.minutes, 1);
  assert.equal(auto.text, "1 min read");
  assert.ok(auto.words > 10);

  const forced = calculateReadingTime(sample, 12);
  assert.equal(forced.minutes, 12);
  assert.equal(forced.text, "12 min read");
});

test("articleFrontmatterSchema validates series, one-word category/subcategory, and rejects invalid values", () => {
  const valid = articleFrontmatterSchema.safeParse({
    title: "Modern Web Architecture",
    description: "A practical systems guide to rendering topologies.",
    date: "2026-12-01",
    category: "Web",
    subcategory: "Architecture",
    tags: ["Architecture"],
    series: { name: "Modern Web Systems", part: 1 },
    faq: [
      {
        question: "When should I use Static Generation?",
        answer: "Use SSG for articles, documentation, and marketing pages.",
      },
    ],
  });
  assert.equal(valid.success, true);

  const invalidMultiWordCategory = articleFrontmatterSchema.safeParse({
    title: "Multi Word Category Example",
    description: "A practical systems guide to rendering topologies.",
    date: "2026-12-01",
    category: "Web Development",
    tags: ["Architecture"],
  });
  assert.equal(invalidMultiWordCategory.success, false);

  const invalidSlug = articleFrontmatterSchema.safeParse({
    title: "Invalid Slug Example",
    description: "A practical systems guide to rendering topologies.",
    date: "2026-12-01",
    category: "Web",
    tags: ["Architecture"],
    slug: "Not_Valid_Slug",
  });
  assert.equal(invalidSlug.success, false);
});

test("searchArticles ranks title matches above body matches and highlights terms", () => {
  const docs = [
    {
      slug: "body-match",
      title: "Container Hardening",
      description: "Securing Linux workloads.",
      category: "DevOps & Cloud",
      categorySlug: "devops-and-cloud",
      tags: ["Docker"],
      date: "2026-11-16",
      readingTimeText: "4 min read",
      author: "Marcus Chen",
      content: "Includes notes on TypeScript strict flags inside build containers.",
    },
    {
      slug: "title-match",
      title: "TypeScript Best Practices",
      description: "Discriminated unions and Zod validation.",
      category: "Programming",
      categorySlug: "programming",
      tags: ["TypeScript"],
      date: "2026-11-28",
      readingTimeText: "5 min read",
      author: "Editorial Team",
      content: "Enable strict compiler checks.",
    },
  ];

  const hits = searchArticles(docs, "TypeScript");
  assert.equal(hits.length, 2);
  assert.equal(hits[0]?.doc.slug, "title-match");

  const parts = splitHighlightParts("TypeScript Best Practices for TypeScript", "typescript");
  assert.equal(parts.filter((p) => p.highlighted).length, 2);
  assert.equal(parts[0]?.highlighted, true);
  assert.equal(parts[0]?.text, "TypeScript");
});

test("feed-views calculates counts and serializes/parses HomeFeed query params", () => {
  assert.equal(isValidViewFilter("quick-look"), true);
  assert.equal(isValidViewFilter("unknown"), false);

  const counts = getViewCounts([
    { date: "2026-12-01", readingTime: { minutes: 3, words: 600, text: "3 min read" } },
    {
      date: "2026-11-10",
      updated: "2026-12-02",
      readingTime: { minutes: 8, words: 1600, text: "8 min read" },
    },
    {
      date: "2026-11-12",
      updated: "2026-11-12",
      readingTime: { minutes: 4, words: 800, text: "4 min read" },
    },
  ]);
  assert.deepEqual(counts, {
    latest: 3,
    "quick-look": 2,
    "deep-dive": 1,
    "recently-updated": 1,
  });

  const validCats = new Set(["ai", "web"]);
  const validTags = new Set(["typescript", "rag"]);

  const url = buildHomeFeedUrl({
    view: "quick-look",
    category: "ai",
    tag: "rag",
    query: "  evals ",
  });
  assert.equal(url, "/?view=quick-look&category=ai&tag=rag&q=evals");

  const parsed = parseHomeFeedSearchParams(url.slice(1), validCats, validTags);
  assert.deepEqual(parsed, {
    view: "quick-look",
    category: "ai",
    tag: "rag",
    query: "evals",
  });

  const fallback = parseHomeFeedSearchParams(
    "?view=invalid&category=missing&tag=missing&q=",
    validCats,
    validTags,
  );
  assert.deepEqual(fallback, {
    view: "latest",
    category: "all",
    tag: "all",
    query: "",
  });

  assert.equal(
    buildHomeFeedUrl({ view: "latest", category: "all", tag: "all", query: "   " }),
    "/",
  );
});

test("renderMarkdownToHtml compiles code, math, headings, escaped currency, and strips unsafe markup", async () => {
  const md = `## Cost & Calibration

Target $\\kappa \\ge 0.75$ before enabling gates.

| Evaluator | Cost |
| :--- | :--- |
| LLM Judge | &#36;0.40–&#36;2.50 |

\`\`\`ts
const ok: boolean = true;
\`\`\`

<script>alert("xss")</script>
[Unsafe](javascript:alert(1))
`;

  const { html, headings } = await renderMarkdownToHtml(md);

  assert.equal(headings.length, 1);
  assert.equal(headings[0]?.text, "Cost & Calibration");
  assert.equal(headings[0]?.id, "cost--calibration");
  assert.ok(html.includes("katex"), "expected KaTeX output for LaTeX math");
  assert.ok(!html.includes("katex-error"), "unexpected KaTeX parse error");
  assert.ok(html.includes("$0.40–$2.50"), "expected literal currency text");
  assert.ok(html.includes("shiki"), "expected Shiki syntax highlighting");
  assert.ok(!html.includes("<script"), "expected script tags to be sanitized");
  assert.ok(!html.includes("javascript:"), "expected javascript: links to be sanitized");
});
