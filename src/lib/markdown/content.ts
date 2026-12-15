import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { cache } from "react";
import { CATEGORY_DESCRIPTIONS, CATEGORY_TAXONOMY, siteConfig } from "@/config/site";
import {
  collectMarkdownFiles,
  inferTaxonomyFromRelativePath,
} from "@/lib/markdown/files";
import {
  articleFrontmatterSchema,
  authorProfileSchema,
  formatFrontmatterErrors,
} from "@/lib/markdown/schema";
import { calculateReadingTime } from "@/lib/markdown/reading-time";
import { slugify, stripMarkdownForSearch } from "@/lib/utils";
import type {
  Article,
  ArticleSummary,
  AuthorProfile,
  CategoryMeta,
  SearchDocument,
  SubcategoryMeta,
  TagMeta,
} from "@/types/article";

const CONTENT_DIR = path.join(process.cwd(), "content");
const ARTICLES_DIR = path.join(CONTENT_DIR, "articles");
const AUTHORS_DIR = path.join(CONTENT_DIR, "authors");

export const getAllAuthors = cache((): AuthorProfile[] => {
  if (!fs.existsSync(AUTHORS_DIR)) {
    return [];
  }

  const files = fs.readdirSync(AUTHORS_DIR).filter((file) => file.endsWith(".json"));
  const authors: AuthorProfile[] = [];

  for (const file of files) {
    const filePath = path.join(AUTHORS_DIR, file);
    const raw = fs.readFileSync(filePath, "utf8");
    const parsedJson = JSON.parse(raw) as unknown;
    const validated = authorProfileSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new Error(`Invalid author JSON in "${file}": ${validated.error.message}`);
    }
    authors.push(validated.data);
  }

  return authors;
});

function matchAuthor(authorNameOrId: string, authors: AuthorProfile[]): AuthorProfile | undefined {
  const normalized = authorNameOrId.trim().toLowerCase();
  return authors.find(
    (author) =>
      author.id.toLowerCase() === normalized ||
      author.name.toLowerCase() === normalized ||
      slugify(author.name) === slugify(authorNameOrId),
  );
}

interface ParsedMarkdownEntry {
  summary: ArticleSummary;
  rawContent: string;
}

const loadAllArticleEntries = cache((): ParsedMarkdownEntry[] => {
  if (!fs.existsSync(ARTICLES_DIR)) {
    return [];
  }

  const files = collectMarkdownFiles(ARTICLES_DIR);
  const authors = getAllAuthors();
  const seenSlugs = new Map<string, string>();
  const entries: ParsedMarkdownEntry[] = [];

  for (const fileName of files) {
    const filePath = path.join(ARTICLES_DIR, ...fileName.split("/"));
    const rawFile = fs.readFileSync(filePath, "utf8");

    let parsed: matter.GrayMatterFile<string>;
    try {
      parsed = matter(rawFile);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to parse YAML frontmatter in "${fileName}": ${message}`);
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

    const result = articleFrontmatterSchema.safeParse(frontmatterInput);
    if (!result.success) {
      throw new Error(formatFrontmatterErrors(fileName, result.error));
    }

    const fm = result.data;
    const baseName = path.posix.basename(fileName, ".md");
    const derivedSlug = fm.slug ?? slugify(baseName);
    if (!derivedSlug) {
      throw new Error(`Could not derive a valid slug from filename "${fileName}".`);
    }

    const existingFile = seenSlugs.get(derivedSlug);
    if (existingFile) {
      throw new Error(
        `Duplicate article slug "${derivedSlug}" detected in "${fileName}" and "${existingFile}".`,
      );
    }
    seenSlugs.set(derivedSlug, fileName);

    const readingTime = calculateReadingTime(parsed.content, fm.readingTime);
    const authorProfile = matchAuthor(fm.author, authors);

    const resolvedAuthor = authorProfile?.name ?? fm.author ?? siteConfig.defaultAuthor;

    const summary: ArticleSummary = {
      slug: derivedSlug,
      fileName,
      title: fm.title,
      description: fm.description,
      date: fm.date,
      updated: fm.updated,
      author: resolvedAuthor,
      authorSlug: authorProfile?.id ?? slugify(resolvedAuthor),
      authorProfile,
      category: fm.category,
      categorySlug: slugify(fm.category),
      ...(fm.subcategory
        ? { subcategory: fm.subcategory, subcategorySlug: slugify(fm.subcategory) }
        : {}),
      tags: fm.tags,
      tagSlugs: fm.tags.map((tag) => ({ name: tag, slug: slugify(tag) })),
      featured: fm.featured,
      readingTime,
      canonicalUrl: fm.canonicalUrl,
      series: fm.series,
      faq: fm.faq,
    };

    entries.push({
      summary,
      rawContent: parsed.content,
    });
  }

  return entries.sort((a, b) => {
    const dateDiff = new Date(b.summary.date).getTime() - new Date(a.summary.date).getTime();
    if (dateDiff !== 0) return dateDiff;
    return a.summary.title.localeCompare(b.summary.title);
  });
});

export const getAllArticles = cache((): ArticleSummary[] => {
  return loadAllArticleEntries().map((entry) => entry.summary);
});

export const getArticleBySlug = cache(async (slug: string): Promise<Article | null> => {
  const entries = loadAllArticleEntries();
  const entry = entries.find((item) => item.summary.slug === slug);

  if (!entry) {
    return null;
  }

  const { renderMarkdownToHtml } = await import("@/lib/markdown/processor");
  const { html, headings } = await renderMarkdownToHtml(entry.rawContent);

  return {
    ...entry.summary,
    rawContent: entry.rawContent,
    html,
    headings,
    plainText: stripMarkdownForSearch(entry.rawContent),
  };
});

export const getAdjacentArticles = cache(
  (slug: string): { prev: ArticleSummary | null; next: ArticleSummary | null } => {
    const articles = getAllArticles();
    const index = articles.findIndex((item) => item.slug === slug);
    if (index === -1) {
      return { prev: null, next: null };
    }

    // Articles are sorted newest-first:
    // "next" chronologically newer is index - 1, "prev" older is index + 1
    return {
      prev: articles[index + 1] ?? null,
      next: articles[index - 1] ?? null,
    };
  },
);

export const getRelatedArticles = cache((article: ArticleSummary, limit = 3): ArticleSummary[] => {
  const candidates = getAllArticles().filter((item) => item.slug !== article.slug);
  const tagSet = new Set(article.tags.map((t) => t.toLowerCase()));

  return candidates
    .map((candidate) => {
      let score = 0;
      if (candidate.categorySlug === article.categorySlug) {
        score += 3;
      }
      for (const tag of candidate.tags) {
        if (tagSet.has(tag.toLowerCase())) {
          score += 2;
        }
      }
      return { candidate, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.candidate.date).getTime() - new Date(a.candidate.date).getTime();
    })
    .slice(0, limit)
    .map((item) => item.candidate);
});

function compareAlphabetical(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

function getCategoryDescription(categoryName: string): string {
  return (
    CATEGORY_DESCRIPTIONS[categoryName] ??
    `In-depth engineering articles, guides, and architectural essays on ${categoryName}.`
  );
}

export const getAllCategories = cache((): CategoryMeta[] => {
  const articles = getAllArticles();
  const map = new Map<
    string,
    {
      meta: Omit<CategoryMeta, "subcategories">;
      subMap: Map<string, SubcategoryMeta>;
    }
  >();

  const ensureCategory = (categoryName: string, categorySlug: string) => {
    let entry = map.get(categorySlug);
    if (!entry) {
      entry = {
        meta: {
          name: categoryName,
          slug: categorySlug,
          description: getCategoryDescription(categoryName),
          count: 0,
        },
        subMap: new Map<string, SubcategoryMeta>(),
      };
      map.set(categorySlug, entry);
    }
    return entry;
  };

  for (const defined of CATEGORY_TAXONOMY) {
    const categorySlug = slugify(defined.name);
    const entry = ensureCategory(defined.name, categorySlug);
    for (const subName of defined.subcategories) {
      const subSlug = slugify(subName);
      if (!entry.subMap.has(subSlug)) {
        entry.subMap.set(subSlug, {
          name: subName,
          slug: subSlug,
          count: 0,
        });
      }
    }
  }

  for (const article of articles) {
    const entry = ensureCategory(article.category, article.categorySlug);
    entry.meta.count += 1;

    if (article.subcategory && article.subcategorySlug) {
      const existingSub = entry.subMap.get(article.subcategorySlug);
      if (existingSub) {
        existingSub.count += 1;
      } else {
        entry.subMap.set(article.subcategorySlug, {
          name: article.subcategory,
          slug: article.subcategorySlug,
          count: 1,
        });
      }
    }
  }

  return Array.from(map.values())
    .map(({ meta, subMap }) => ({
      ...meta,
      subcategories: Array.from(subMap.values()).sort((a, b) =>
        compareAlphabetical(a.name, b.name),
      ),
    }))
    .sort((a, b) => compareAlphabetical(a.name, b.name));
});

export const getArticlesByCategory = cache(
  (categorySlug: string): { category: CategoryMeta | null; articles: ArticleSummary[] } => {
    const categories = getAllCategories();
    const category = categories.find((c) => c.slug === categorySlug) ?? null;
    if (!category) {
      return { category: null, articles: [] };
    }

    const articles = getAllArticles().filter((a) => a.categorySlug === categorySlug);
    return { category, articles };
  },
);

export const getArticlesBySubcategory = cache(
  (
    categorySlug: string,
    subcategorySlug: string,
  ): {
    category: CategoryMeta | null;
    subcategory: SubcategoryMeta | null;
    articles: ArticleSummary[];
  } => {
    const { category, articles } = getArticlesByCategory(categorySlug);
    if (!category) {
      return { category: null, subcategory: null, articles: [] };
    }

    const subcategory = category.subcategories.find((s) => s.slug === subcategorySlug) ?? null;
    if (!subcategory) {
      return { category, subcategory: null, articles: [] };
    }

    return {
      category,
      subcategory,
      articles: articles.filter((a) => a.subcategorySlug === subcategorySlug),
    };
  },
);

export const getAllTags = cache((): TagMeta[] => {
  const articles = getAllArticles();
  const map = new Map<string, TagMeta>();

  for (const article of articles) {
    for (const tag of article.tagSlugs) {
      const existing = map.get(tag.slug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(tag.slug, {
          name: tag.name,
          slug: tag.slug,
          count: 1,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
});

export const getArticlesByTag = cache(
  (tagSlug: string): { tag: TagMeta | null; articles: ArticleSummary[] } => {
    const tags = getAllTags();
    const tag = tags.find((t) => t.slug === tagSlug) ?? null;
    if (!tag) {
      return { tag: null, articles: [] };
    }

    const articles = getAllArticles().filter((a) =>
      a.tagSlugs.some((item) => item.slug === tagSlug),
    );
    return { tag, articles };
  },
);

export const getArticlesInSeries = cache((seriesName: string): ArticleSummary[] => {
  const normalized = seriesName.trim().toLowerCase();
  return getAllArticles()
    .filter((article) => article.series?.name.trim().toLowerCase() === normalized)
    .sort((a, b) => (a.series?.part ?? 0) - (b.series?.part ?? 0));
});

export const getAuthorBySlug = cache(
  (authorSlug: string): { author: AuthorProfile | null; articles: ArticleSummary[] } => {
    const authors = getAllAuthors();
    const normalizedSlug = authorSlug.toLowerCase();
    const matchedProfile = authors.find(
      (a) => a.id.toLowerCase() === normalizedSlug || slugify(a.name) === normalizedSlug,
    );

    if (matchedProfile) {
      const profileId = matchedProfile.id.toLowerCase();
      const profileNameSlug = slugify(matchedProfile.name);
      const articles = getAllArticles().filter(
        (a) =>
          a.authorSlug === profileId ||
          a.authorSlug === profileNameSlug ||
          slugify(a.author) === profileNameSlug,
      );
      return { author: matchedProfile, articles };
    }

    const articles = getAllArticles().filter((a) => a.authorSlug === authorSlug);
    const firstArticle = articles[0];
    if (!firstArticle) {
      return { author: null, articles: [] };
    }

    return {
      author: {
        id: authorSlug,
        name: firstArticle.author,
        role: "Contributor",
        bio: `Engineering writer at ${siteConfig.name}.`,
      },
      articles,
    };
  },
);

export const getSearchDocuments = cache((): SearchDocument[] => {
  return loadAllArticleEntries().map(({ summary, rawContent }) => ({
      slug: summary.slug,
      title: summary.title,
      description: summary.description,
      category: summary.category,
      categorySlug: summary.categorySlug,
      ...(summary.subcategory
        ? { subcategory: summary.subcategory, subcategorySlug: summary.subcategorySlug }
        : {}),
      tags: summary.tags,
      date: summary.date,
      readingTimeText: summary.readingTime.text,
      author: summary.author,
      content: stripMarkdownForSearch(rawContent),
    }));
});

export interface RawArticleRecord {
  summary: ArticleSummary;
  rawContent: string;
}

export const getAllRawArticles = cache((): RawArticleRecord[] => {
  return loadAllArticleEntries().map((entry) => ({
    summary: entry.summary,
    rawContent: entry.rawContent,
  }));
});
