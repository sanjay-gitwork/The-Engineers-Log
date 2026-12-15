import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import {
  articleFrontmatterSchema,
  authorProfileSchema,
  formatFrontmatterErrors,
} from "../src/lib/markdown/schema.ts";
import {
  collectMarkdownFiles,
  inferTaxonomyFromRelativePath,
} from "../src/lib/markdown/files.ts";
import { CATEGORY_TAXONOMY, siteConfig } from "../src/config/site.ts";
import { slugify } from "../src/lib/slugify.ts";

const ARTICLES_DIR = path.join(process.cwd(), "content", "articles");
const AUTHORS_DIR = path.join(process.cwd(), "content", "authors");

let errors = 0;
let warnings = 0;

const TITLE_TEMPLATE_SUFFIX_LENGTH = ` | ${siteConfig.name}`.length;

function checkArticleSeo(fileName, data, markdownContent) {
  const renderedTitleLength = data.title.length + TITLE_TEMPLATE_SUFFIX_LENGTH;
  if (renderedTitleLength > 60) {
    console.warn(
      `[SEO WARN] ${fileName}: rendered <title> is ${renderedTitleLength} chars (>60 may truncate in SERPs; title is ${data.title.length} chars).`,
    );
    warnings += 1;
  }

  if (data.description.length < 120 || data.description.length > 160) {
    console.warn(
      `[SEO WARN] ${fileName}: description is ${data.description.length} chars (recommended 120–160).`,
    );
    warnings += 1;
  }

  const mdast = unified().use(remarkParse).use(remarkGfm).parse(markdownContent);
  let previousHeadingDepth = 1; // Page title renders <h1>

  visit(mdast, (node) => {
    if (node.type === "heading") {
      if (node.depth === 1) {
        console.warn(
          `[SEO WARN] ${fileName}: extra "# H1" inside Markdown body (page title already renders <h1>).`,
        );
        warnings += 1;
      } else if (node.depth > previousHeadingDepth + 1) {
        console.warn(
          `[SEO WARN] ${fileName}: skipped heading level (h${previousHeadingDepth} -> h${node.depth}).`,
        );
        warnings += 1;
      }
      previousHeadingDepth = node.depth;
    }

    if (node.type === "image") {
      if (!node.alt || !node.alt.trim()) {
        console.warn(`[SEO WARN] ${fileName}: image "${node.url}" is missing alt text.`);
        warnings += 1;
      }
    }

    if (node.type === "html" && typeof node.value === "string") {
      for (const match of node.value.matchAll(/<img\b[^>]*>/gi)) {
        const tag = match[0];
        const altMatch = tag.match(/\balt=["']([^"']*)["']/i);
        if (!altMatch || !altMatch[1].trim()) {
          console.warn(`[SEO WARN] ${fileName}: HTML <img> is missing non-empty alt attribute.`);
          warnings += 1;
        }
      }
    }
  });
}

if (!fs.existsSync(ARTICLES_DIR)) {
  console.error(`[ERROR] Missing directory: ${ARTICLES_DIR}`);
  process.exit(1);
}

const files = collectMarkdownFiles(ARTICLES_DIR);
const seenSlugs = new Map();
const seenSeriesParts = new Map();

for (const fileName of files) {
  const fullPath = path.join(ARTICLES_DIR, ...fileName.split("/"));
  const raw = fs.readFileSync(fullPath, "utf8");

  let parsed;
  try {
    parsed = matter(raw);
  } catch (err) {
    console.error(`[ERROR] ${fileName}: YAML parse error — ${err.message}`);
    errors += 1;
    continue;
  }

  const inferred = inferTaxonomyFromRelativePath(fileName, CATEGORY_TAXONOMY, slugify);
  const frontmatterInput = {
    ...parsed.data,
    ...(parsed.data?.category ? {} : inferred.category ? { category: inferred.category } : {}),
    ...(parsed.data?.subcategory
      ? {}
      : inferred.subcategory
        ? { subcategory: inferred.subcategory }
        : {}),
  };

  const res = articleFrontmatterSchema.safeParse(frontmatterInput);
  if (!res.success) {
    console.error(`[ERROR] ${formatFrontmatterErrors(fileName, res.error)}`);
    errors += 1;
    continue;
  }

  const slug = res.data.slug ?? slugify(path.posix.basename(fileName, ".md"));
  if (seenSlugs.has(slug)) {
    console.error(
      `[ERROR] ${fileName}: Duplicate slug "${slug}" already defined by "${seenSlugs.get(slug)}"`,
    );
    errors += 1;
  } else {
    seenSlugs.set(slug, fileName);
  }

  if (res.data.series) {
    const seriesKey = res.data.series.name.trim().toLowerCase();
    const partsMap = seenSeriesParts.get(seriesKey) ?? new Map();
    const existingPartFile = partsMap.get(res.data.series.part);
    if (existingPartFile) {
      console.error(
        `[ERROR] ${fileName}: Duplicate series part ${res.data.series.part} for "${res.data.series.name}" (already used by "${existingPartFile}")`,
      );
      errors += 1;
    } else {
      partsMap.set(res.data.series.part, fileName);
      seenSeriesParts.set(seriesKey, partsMap);
    }
  }

  checkArticleSeo(fileName, res.data, parsed.content);
}

if (fs.existsSync(AUTHORS_DIR)) {
  const authorFiles = fs.readdirSync(AUTHORS_DIR).filter((f) => f.endsWith(".json"));
  for (const authorFile of authorFiles) {
    try {
      const parsedJson = JSON.parse(
        fs.readFileSync(path.join(AUTHORS_DIR, authorFile), "utf8"),
      );
      const res = authorProfileSchema.safeParse(parsedJson);
      if (!res.success) {
        console.error(`[ERROR] authors/${authorFile}: ${res.error.message}`);
        errors += 1;
      }
    } catch (err) {
      console.error(`[ERROR] authors/${authorFile}: Invalid JSON — ${err.message}`);
      errors += 1;
    }
  }
}

if (errors > 0) {
  console.error(`\nValidation failed with ${errors} error(s) and ${warnings} warning(s).`);
  process.exit(1);
}

console.log(
  `Content validation passed: ${files.length} Markdown file(s) checked (${warnings} SEO/content warning(s)).`,
);
