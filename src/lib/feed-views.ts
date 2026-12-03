import type { ArticleSummary } from "@/types/article";

export type ViewFilter = "latest" | "quick-look" | "deep-dive" | "recently-updated";

export const QUICK_LOOK_MAX_MINUTES = 4;

export interface ViewCounts {
  latest: number;
  "quick-look": number;
  "deep-dive": number;
  "recently-updated": number;
}

export const DISCOVER_VIEW_DEFINITIONS: ReadonlyArray<{
  id: ViewFilter;
  label: string;
  href: string;
}> = [
  { id: "latest", label: "Latest", href: "/" },
  { id: "quick-look", label: "Quick Look", href: "/?view=quick-look" },
  { id: "deep-dive", label: "Deep Dive", href: "/?view=deep-dive" },
  { id: "recently-updated", label: "Recently Updated", href: "/?view=recently-updated" },
];

export function isValidViewFilter(value: string | null | undefined): value is ViewFilter {
  return (
    value === "latest" ||
    value === "quick-look" ||
    value === "deep-dive" ||
    value === "recently-updated"
  );
}

export function isArticleUpdated(article: Pick<ArticleSummary, "date" | "updated">): boolean {
  return Boolean(article.updated && article.updated !== article.date);
}

export function getViewCounts(
  articles: ReadonlyArray<Pick<ArticleSummary, "date" | "updated" | "readingTime">>,
): ViewCounts {
  let quickLook = 0;
  let deepDive = 0;
  let recentlyUpdated = 0;

  for (const article of articles) {
    if (article.readingTime.minutes <= QUICK_LOOK_MAX_MINUTES) {
      quickLook += 1;
    } else {
      deepDive += 1;
    }

    if (isArticleUpdated(article)) {
      recentlyUpdated += 1;
    }
  }

  return {
    latest: articles.length,
    "quick-look": quickLook,
    "deep-dive": deepDive,
    "recently-updated": recentlyUpdated,
  };
}

export interface HomeFeedQueryState {
  view: ViewFilter;
  category: string;
  tag: string;
  query: string;
}

export function parseHomeFeedSearchParams(
  search: string | URLSearchParams,
  validCategories?: ReadonlySet<string>,
  validTags?: ReadonlySet<string>,
): HomeFeedQueryState {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;

  const rawView = params.get("view");
  const rawCategory = params.get("category")?.trim() || "all";
  const rawTag = params.get("tag")?.trim() || "all";
  const rawQuery = params.get("q") ?? "";

  const category =
    rawCategory !== "all" && (!validCategories || validCategories.has(rawCategory))
      ? rawCategory
      : "all";
  const tag = rawTag !== "all" && (!validTags || validTags.has(rawTag)) ? rawTag : "all";

  return {
    view: isValidViewFilter(rawView) ? rawView : "latest",
    category,
    tag,
    query: rawQuery,
  };
}

export function buildHomeFeedUrl({ view, category, tag, query }: HomeFeedQueryState): string {
  const params = new URLSearchParams();

  if (view !== "latest") {
    params.set("view", view);
  }
  if (category && category !== "all") {
    params.set("category", category);
  }
  if (tag && tag !== "all") {
    params.set("tag", tag);
  }
  const trimmedQuery = query.trim();
  if (trimmedQuery) {
    params.set("q", trimmedQuery);
  }

  const serialized = params.toString();
  return serialized ? `/?${serialized}` : "/";
}
