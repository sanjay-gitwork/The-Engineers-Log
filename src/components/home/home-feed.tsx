"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Hash,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ArticleListCard } from "@/components/articles/article-list-card";
import { Highlight, SearchInputWithTopics } from "@/components/search/search-controls";
import { searchArticles } from "@/lib/search/search-engine";
import {
  DISCOVER_VIEW_DEFINITIONS,
  QUICK_LOOK_MAX_MINUTES,
  buildHomeFeedUrl,
  getViewCounts,
  isArticleUpdated,
  isValidViewFilter,
  parseHomeFeedSearchParams,
  type HomeFeedQueryState,
  type ViewFilter,
} from "@/lib/feed-views";
import { cn } from "@/lib/utils";
import type { ArticleSummary, CategoryMeta, SearchDocument, TagMeta } from "@/types/article";

type SortOption = "newest" | "updated" | "shortest" | "longest";

const VIEW_ICONS: Record<ViewFilter, LucideIcon> = {
  latest: Sparkles,
  "quick-look": Zap,
  "deep-dive": BookOpen,
  "recently-updated": RefreshCw,
};

const VIEW_OPTIONS = DISCOVER_VIEW_DEFINITIONS.map((item) => ({
  ...item,
  icon: VIEW_ICONS[item.id],
}));

function compareArticles(a: ArticleSummary, b: ArticleSummary, sortBy: SortOption): number {
  if (sortBy === "updated") {
    return new Date(b.updated ?? b.date).getTime() - new Date(a.updated ?? a.date).getTime();
  }
  if (sortBy === "shortest") {
    return a.readingTime.minutes - b.readingTime.minutes;
  }
  if (sortBy === "longest") {
    return b.readingTime.minutes - a.readingTime.minutes;
  }
  return new Date(b.date).getTime() - new Date(a.date).getTime();
}

interface HomeFeedProps {
  siteName: string;
  articles: ArticleSummary[];
  documents: SearchDocument[];
  categories: CategoryMeta[];
  tags: TagMeta[];
  initialCount?: number;
  pageSize?: number;
}

export function HomeFeed({
  siteName,
  articles,
  documents,
  categories,
  tags,
  initialCount = 10,
  pageSize = 10,
}: HomeFeedProps) {
  const [activeView, setActiveView] = React.useState<ViewFilter>("latest");
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all");
  const [selectedTag, setSelectedTag] = React.useState<string>("all");
  const [query, setQuery] = React.useState<string>("");
  const [visibleCount, setVisibleCount] = React.useState<number>(initialCount);
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);

  const validCategorySlugs = React.useMemo(
    () => new Set(categories.map((cat) => cat.slug)),
    [categories],
  );
  const validTagSlugs = React.useMemo(() => new Set(tags.map((tag) => tag.slug)), [tags]);

  const activeCategory = React.useMemo(
    () => categories.find((cat) => cat.slug === selectedCategory) ?? null,
    [categories, selectedCategory],
  );

  const sortBy: SortOption = React.useMemo(() => {
    if (activeView === "quick-look") return "shortest";
    if (activeView === "deep-dive") return "longest";
    if (activeView === "recently-updated") return "updated";
    return "newest";
  }, [activeView]);

  const viewCounts = React.useMemo(() => getViewCounts(articles), [articles]);

  const articleBySlug = React.useMemo(() => {
    const map = new Map<string, ArticleSummary>();
    for (const article of articles) {
      map.set(article.slug, article);
    }
    return map;
  }, [articles]);

  const replaceUrl = React.useCallback(
    (nextState: HomeFeedQueryState, notifyViewChange = false) => {
      const nextUrl = buildHomeFeedUrl(nextState);
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
      if (notifyViewChange) {
        window.dispatchEvent(new CustomEvent("engineers-log:view-changed"));
      }
    },
    [],
  );

  const handleViewSelect = (view: ViewFilter) => {
    const nextView: ViewFilter = activeView === view && view !== "latest" ? "latest" : view;
    setActiveView(nextView);
    replaceUrl(
      { view: nextView, category: selectedCategory, tag: selectedTag, query },
      true,
    );
  };

  const handleCategorySelect = (categorySlug: string) => {
    setSelectedCategory(categorySlug);
    replaceUrl({ view: activeView, category: categorySlug, tag: selectedTag, query });
  };

  const handleTagSelect = (tagSlug: string) => {
    setSelectedTag(tagSlug);
    replaceUrl({ view: activeView, category: selectedCategory, tag: tagSlug, query });
  };

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    replaceUrl({ view: activeView, category: selectedCategory, tag: selectedTag, query: nextQuery });
  };

  React.useEffect(() => {
    const syncFromUrl = () => {
      const parsed = parseHomeFeedSearchParams(
        window.location.search,
        validCategorySlugs,
        validTagSlugs,
      );
      setActiveView(parsed.view);
      setSelectedCategory(parsed.category);
      setSelectedTag(parsed.tag);
      setQuery(parsed.query);
    };

    const onSetView = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (isValidViewFilter(detail)) {
        setActiveView(detail);
        const currentParams = parseHomeFeedSearchParams(
          window.location.search,
          validCategorySlugs,
          validTagSlugs,
        );
        replaceUrl({ ...currentParams, view: detail }, true);
      }
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("engineers-log:set-view", onSetView);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("engineers-log:set-view", onSetView);
    };
  }, [validCategorySlugs, validTagSlugs, replaceUrl]);

  const resetFilters = () => {
    setActiveView("latest");
    setSelectedCategory("all");
    setSelectedTag("all");
    setQuery("");
    setVisibleCount(initialCount);
    replaceUrl({ view: "latest", category: "all", tag: "all", query: "" }, true);
  };

  const hasActiveFilters =
    activeView !== "latest" ||
    selectedCategory !== "all" ||
    selectedTag !== "all" ||
    query.trim().length > 0;

  const trimmedQuery = query.trim();

  const matchesFilters = React.useCallback(
    (article: ArticleSummary) => {
      if (activeView === "quick-look" && article.readingTime.minutes > QUICK_LOOK_MAX_MINUTES) {
        return false;
      }
      if (activeView === "deep-dive" && article.readingTime.minutes <= QUICK_LOOK_MAX_MINUTES) {
        return false;
      }
      if (activeView === "recently-updated" && !isArticleUpdated(article)) {
        return false;
      }
      if (selectedCategory !== "all" && article.categorySlug !== selectedCategory) {
        return false;
      }
      if (selectedTag !== "all" && !article.tagSlugs.some((t) => t.slug === selectedTag)) {
        return false;
      }
      return true;
    },
    [activeView, selectedCategory, selectedTag],
  );

  const filteredArticles = React.useMemo(() => {
    if (trimmedQuery) return [];
    return articles.filter(matchesFilters).sort((a, b) => compareArticles(a, b, sortBy));
  }, [articles, matchesFilters, sortBy, trimmedQuery]);

  const searchHits = React.useMemo(() => {
    if (!trimmedQuery) return [];
    const scopedDocs = documents.filter((doc) => {
      const summary = articleBySlug.get(doc.slug);
      return summary ? matchesFilters(summary) : true;
    });
    const hits = searchArticles(scopedDocs, query);
    if (sortBy === "newest" && activeView === "latest") {
      return hits;
    }
    return [...hits].sort((a, b) => {
      const sa = articleBySlug.get(a.doc.slug);
      const sb = articleBySlug.get(b.doc.slug);
      return sa && sb ? compareArticles(sa, sb, sortBy) : 0;
    });
  }, [documents, articleBySlug, matchesFilters, query, trimmedQuery, sortBy, activeView]);

  React.useEffect(() => {
    setVisibleCount(initialCount);
  }, [activeView, selectedCategory, selectedTag, query, initialCount]);

  const totalCount = trimmedQuery ? searchHits.length : filteredArticles.length;
  const visibleSearchHits = trimmedQuery ? searchHits.slice(0, visibleCount) : [];
  const visibleArticles = trimmedQuery ? [] : filteredArticles.slice(0, visibleCount);
  const shownCount = trimmedQuery ? visibleSearchHits.length : visibleArticles.length;
  const remaining = Math.max(0, totalCount - shownCount);
  const hasMore = remaining > 0;

  React.useEffect(() => {
    if (!hasMore) return;
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + pageSize, totalCount));
        }
      },
      { rootMargin: "240px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, pageSize, totalCount, shownCount]);

  const popularTags = React.useMemo(() => tags.slice(0, 50), [tags]);
  const activeTagObj = React.useMemo(
    () => tags.find((tag) => tag.slug === selectedTag) ?? null,
    [tags, selectedTag],
  );
  const activeViewLabel = VIEW_OPTIONS.find((v) => v.id === activeView)?.label ?? "Latest";
  const baseTitle = activeCategory
    ? activeView === "latest"
      ? activeCategory.name
      : `${activeCategory.name} · ${activeViewLabel}`
    : activeView === "latest"
      ? "Latest Posts"
      : activeViewLabel;
  const feedTitle = activeTagObj ? `${baseTitle} · #${activeTagObj.name}` : baseTitle;

  return (
    <div className="grid gap-6 md:grid-cols-12 md:items-start xl:gap-8">
      {/* Left Column: Discover & Categories Tab Menu (2-col on tablet md/lg, 3-col on desktop xl+; mobile uses SideNav) */}
      <aside
        aria-label="Reading views and categories"
        className="hidden min-w-0 space-y-5 md:sticky md:top-24 md:col-span-4 md:block xl:col-span-3"
      >
        <section
          aria-labelledby="left-views-heading"
          className="rounded-xl bg-surface p-4"
        >
          <h2
            id="left-views-heading"
            className="px-2.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle"
          >
            Discover
          </h2>

          <nav aria-label="Filter articles by reading view" className="mt-2">
            <ul className="flex flex-wrap gap-1 md:flex-col md:gap-0.5">
              {VIEW_OPTIONS.map(({ id, label, icon: Icon }) => {
                const isActive = activeView === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => handleViewSelect(id)}
                      aria-pressed={isActive}
                      className={cn(
                        "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
                        isActive
                          ? "bg-accent-muted font-medium text-accent"
                          : "text-fg-muted hover:bg-surface-elevated hover:text-fg",
                      )}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </span>

                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs tabular-nums",
                          isActive ? "text-accent" : "text-fg-subtle",
                        )}
                      >
                        {viewCounts[id]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </section>

        <section
          aria-labelledby="left-categories-heading"
          className="rounded-xl bg-surface p-4"
        >
          <div className="flex items-center justify-between gap-2 px-2.5">
            <h2
              id="left-categories-heading"
              className="text-xs font-semibold uppercase tracking-wider text-fg-subtle"
            >
              Categories
            </h2>

            {selectedCategory !== "all" && (
              <button
                type="button"
                onClick={() => handleCategorySelect("all")}
                aria-label="Clear category filter"
                className="text-xs font-medium text-accent hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <nav aria-label="Filter articles by category" className="mt-2">
            <ul className="flex flex-wrap gap-1 md:flex-col md:gap-0.5">
              <li>
                <button
                  type="button"
                  onClick={() => handleCategorySelect("all")}
                  aria-pressed={selectedCategory === "all"}
                  className={cn(
                    "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
                    selectedCategory === "all"
                      ? "bg-accent-muted font-medium text-accent"
                      : "text-fg-muted hover:bg-surface-elevated hover:text-fg",
                  )}
                >
                  <span className="truncate">All Topics</span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-xs tabular-nums",
                      selectedCategory === "all" ? "text-accent" : "text-fg-subtle",
                    )}
                  >
                    {articles.length}
                  </span>
                </button>
              </li>

              {categories.map((category) => {
                const isActive = selectedCategory === category.slug;

                return (
                  <li key={category.slug}>
                    <button
                      type="button"
                      onClick={() =>
                        handleCategorySelect(
                          selectedCategory === category.slug ? "all" : category.slug,
                        )
                      }
                      aria-pressed={isActive}
                      className={cn(
                        "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
                        isActive
                          ? "bg-accent-muted font-medium text-accent"
                          : "text-fg-muted hover:bg-surface-elevated hover:text-fg",
                      )}
                    >
                      <span className="truncate">{category.name}</span>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs tabular-nums",
                          isActive ? "text-accent" : "text-fg-subtle",
                        )}
                      >
                        {category.count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {activeCategory && (
            <div className="mt-3 px-2.5 text-xs">
              <p className="leading-relaxed text-fg-muted">{activeCategory.description}</p>
              <Link
                href={`/category/${activeCategory.slug}`}
                className="mt-1.5 inline-flex items-center gap-1 font-medium text-accent hover:underline"
              >
                Open {activeCategory.name} archive
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      </aside>

      {/* Middle Column: Search & Quick Topics (with Tags dropdown) + Search-Style Article Cards */}
      <div className="min-w-0 md:col-span-8 xl:col-span-6">
        <h1 className="sr-only">{siteName}</h1>

        {/* Compact Discover view selector for mobile (< md) */}
        <nav
          aria-label="Discover reading views"
          className="mb-4 flex flex-wrap items-center gap-1.5 md:hidden"
        >
          {VIEW_OPTIONS.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleViewSelect(id)}
                aria-pressed={isActive}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-accent-muted text-accent"
                    : "bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                <span
                  className={cn(
                    "font-mono tabular-nums",
                    isActive ? "text-accent" : "text-fg-subtle",
                  )}
                >
                  {viewCounts[id]}
                </span>
              </button>
            );
          })}
        </nav>

        <section aria-label="Search articles" className="mb-5 border-b border-border pb-5">
          <SearchInputWithTopics
            query={query}
            onQueryChange={handleQueryChange}
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="home-category-filter" className="sr-only">
                  Filter by category
                </label>
                <select
                  id="home-category-filter"
                  value={selectedCategory}
                  onChange={(e) => handleCategorySelect(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-medium text-fg focus:border-accent focus:outline-none sm:h-8 sm:w-auto sm:flex-none md:hidden"
                >
                  <option value="all">All Topics ({articles.length})</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.name} ({category.count})
                    </option>
                  ))}
                </select>

                <label htmlFor="home-tag-filter" className="sr-only">
                  Filter by tag
                </label>
                <select
                  id="home-tag-filter"
                  value={selectedTag}
                  onChange={(e) => handleTagSelect(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-medium text-fg focus:border-accent focus:outline-none sm:h-8 sm:w-auto sm:flex-none"
                >
                  <option value="all">All Tags ({tags.length})</option>
                  {tags.map((tag) => (
                    <option key={tag.slug} value={tag.slug}>
                      #{tag.name} ({tag.count})
                    </option>
                  ))}
                </select>
              </div>
            }
          />
        </section>

        <section aria-labelledby="feed-heading">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 id="feed-heading" className="text-lg font-semibold tracking-tight text-fg">
                {feedTitle}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-fg-subtle">
                {trimmedQuery
                  ? `${totalCount} ${totalCount === 1 ? "result" : "results"} for “${trimmedQuery}”`
                  : `Showing ${shownCount} of ${totalCount} ${totalCount === 1 ? "article" : "articles"}`}
              </p>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          {totalCount === 0 ? (
            <div className="rounded-xl bg-surface p-10 text-center">
              <p className="text-sm font-semibold text-fg">No matching articles found</p>
              <p className="mt-1.5 text-xs text-fg-muted">
                Try fewer keywords or reset the filters to browse all essays.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl border border-border bg-surface-elevated px-3.5 py-1.5 text-xs font-medium text-fg hover:border-border-strong"
                >
                  Reset filters
                </button>
              </div>
            </div>
          ) : (
            <>
              <ul className="space-y-4">
                {trimmedQuery
                  ? visibleSearchHits.map(({ doc, snippet }) => {
                      const summary = articleBySlug.get(doc.slug);
                      return (
                        <li key={doc.slug}>
                          <ArticleListCard
                            slug={doc.slug}
                            category={doc.category}
                            subcategory={doc.subcategory}
                            author={doc.author}
                            date={doc.date}
                            updated={summary?.updated}
                            readingTimeText={doc.readingTimeText}
                            title={<Highlight text={doc.title} query={query} />}
                            description={<Highlight text={snippet} query={query} />}
                            tags={doc.tags}
                            renderTag={(tag) => <Highlight text={tag} query={query} />}
                            series={summary?.series}
                            showBookmark
                            authorPosition="bottom-right"
                            headingLevel="h3"
                          />
                        </li>
                      );
                    })
                  : visibleArticles.map((article) => (
                      <li key={article.slug}>
                        <ArticleListCard
                          slug={article.slug}
                          category={article.category}
                          subcategory={article.subcategory}
                          author={article.author}
                          date={article.date}
                          updated={article.updated}
                          readingTimeText={article.readingTime.text}
                          title={article.title}
                          description={article.description}
                          tags={article.tags}
                          series={article.series}
                          showBookmark
                          authorPosition="bottom-right"
                          headingLevel="h3"
                        />
                      </li>
                    ))}
              </ul>

              {hasMore ? (
                <div
                  ref={loadMoreRef}
                  className="mt-6 flex items-center justify-center py-4 font-mono text-xs text-fg-subtle"
                >
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => Math.min(prev + pageSize, totalCount))}
                    className="rounded-xl border border-border bg-surface px-4 py-2 text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                  >
                    Loading more ({remaining} remaining)
                  </button>
                </div>
              ) : (
                <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-5">
                  <span className="font-mono text-xs text-fg-subtle">
                    End of list ({totalCount} total)
                  </span>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Right Column: Popular Tags (hidden in tablet md/lg for 2-column layout; shown on desktop xl+) */}
      <aside
        aria-label="Popular tags"
        className="min-w-0 space-y-6 md:hidden xl:sticky xl:top-24 xl:col-span-3 xl:block"
      >
        {popularTags.length > 0 && (
          <section
            aria-labelledby="sidebar-tags-heading"
            className="rounded-xl bg-surface p-5"
          >
            <h2
              id="sidebar-tags-heading"
              className="inline-flex items-center gap-1.5 text-sm font-semibold tracking-tight text-fg"
            >
              <Hash className="h-4 w-4 text-accent" aria-hidden="true" />
              Popular Tags
            </h2>

            <div className="mt-3 flex flex-wrap gap-2.5">
              {popularTags.map((tag) => {
                const isActive = selectedTag === tag.slug;
                return (
                  <button
                    key={tag.slug}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      handleTagSelect(selectedTag === tag.slug ? "all" : tag.slug)
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs transition-colors",
                      isActive
                        ? "border-accent bg-accent text-accent-fg"
                        : "border-border bg-surface-elevated text-fg-muted hover:border-border-strong hover:text-fg",
                    )}
                  >
                    <span>#{tag.name}</span>
                    <span
                      className={cn(
                        "font-mono text-xs",
                        isActive ? "text-accent-fg/80" : "text-fg-subtle",
                      )}
                    >
                      {tag.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
