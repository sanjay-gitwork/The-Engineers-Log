"use client";

import * as React from "react";
import { FeedResults } from "@/components/home/feed-results";
import { HomeSidebar } from "@/components/home/home-sidebar";
import { MobileDiscoverBar } from "@/components/home/mobile-discover-bar";
import { PopularTagsSidebar } from "@/components/home/popular-tags-sidebar";
import { DISCOVER_ITEMS } from "@/components/navigation/discover-items";
import { SearchInputWithTopics } from "@/components/search/search-controls";
import { searchArticles } from "@/lib/search/search-engine";
import {
  QUICK_LOOK_MAX_MINUTES,
  buildHomeFeedUrl,
  getViewCounts,
  isArticleUpdated,
  isValidViewFilter,
  parseHomeFeedSearchParams,
  type HomeFeedQueryState,
  type ViewFilter,
} from "@/lib/feed-views";
import type { ArticleSummary, CategoryMeta, SearchDocument, TagMeta } from "@/types/article";

type SortOption = "newest" | "updated" | "shortest" | "longest";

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
  articles: ArticleSummary[];
  categories: CategoryMeta[];
  tags: TagMeta[];
  initialCount?: number;
  pageSize?: number;
}

/**
 * 3-column homepage feed orchestrating URL-synced views, category/tag filters,
 * lazily loaded full-text search, and pagination.
 */
export function HomeFeed({
  articles,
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
  const [fullDocuments, setFullDocuments] = React.useState<SearchDocument[] | null>(null);
  const searchFetchStartedRef = React.useRef(false);
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);

  const ensureSearchIndexLoaded = React.useCallback(() => {
    if (searchFetchStartedRef.current || articles.length === 0) return;
    searchFetchStartedRef.current = true;

    fetch("/search-index.json")
      .then((res) => (res.ok ? (res.json() as Promise<SearchDocument[]>) : null))
      .then((docs) => {
        if (Array.isArray(docs)) {
          setFullDocuments(docs);
        } else {
          searchFetchStartedRef.current = false;
        }
      })
      .catch(() => {
        searchFetchStartedRef.current = false;
      });
  }, [articles.length]);

  const fallbackDocuments = React.useMemo<SearchDocument[]>(
    () =>
      articles.map((article) => ({
        slug: article.slug,
        title: article.title,
        description: article.description,
        category: article.category,
        categorySlug: article.categorySlug,
        ...(article.subcategory
          ? { subcategory: article.subcategory, subcategorySlug: article.subcategorySlug }
          : {}),
        tags: article.tags,
        date: article.date,
        readingTimeText: article.readingTime.text,
        author: article.author,
        content: "",
      })),
    [articles],
  );

  const activeDocuments = fullDocuments ?? fallbackDocuments;

  const validCategorySlugs = React.useMemo(
    () => new Set(categories.map((cat) => cat.slug)),
    [categories],
  );
  const validTagSlugs = React.useMemo(() => new Set(tags.map((tag) => tag.slug)), [tags]);

  const activeCategory = React.useMemo(
    () => categories.find((cat) => cat.slug === selectedCategory) ?? null,
    [categories, selectedCategory],
  );

  const quickTopics = React.useMemo(
    () =>
      tags.length > 0
        ? tags.slice(0, 7).map((tag) => tag.name)
        : categories.slice(0, 6).map((category) => category.name),
    [tags, categories],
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
    if (nextQuery.trim().length > 0) {
      ensureSearchIndexLoaded();
    }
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
      if (parsed.query.trim().length > 0) {
        ensureSearchIndexLoaded();
      }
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
  }, [validCategorySlugs, validTagSlugs, replaceUrl, ensureSearchIndexLoaded]);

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
    const scopedDocs = activeDocuments.filter((doc) => {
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
  }, [activeDocuments, articleBySlug, matchesFilters, query, trimmedQuery, sortBy, activeView]);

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
  const activeViewLabel = DISCOVER_ITEMS.find((v) => v.id === activeView)?.label ?? "Latest";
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
      <HomeSidebar
        activeView={activeView}
        viewCounts={viewCounts}
        onSelectView={handleViewSelect}
        categories={categories}
        selectedCategory={selectedCategory}
        activeCategory={activeCategory}
        totalArticlesCount={articles.length}
        onSelectCategory={handleCategorySelect}
      />

      <div className="min-w-0 md:col-span-8 xl:col-span-6">
        <MobileDiscoverBar
          activeView={activeView}
          viewCounts={viewCounts}
          onSelectView={handleViewSelect}
        />

        <section aria-label="Search articles" className="mb-5 border-b border-border pb-5">
          <SearchInputWithTopics
            query={query}
            onQueryChange={handleQueryChange}
            onSearchFocus={ensureSearchIndexLoaded}
            quickTopics={quickTopics}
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

        <FeedResults
          feedTitle={feedTitle}
          trimmedQuery={trimmedQuery}
          query={query}
          totalCount={totalCount}
          shownCount={shownCount}
          remaining={remaining}
          hasMore={hasMore}
          hasActiveFilters={hasActiveFilters}
          visibleArticles={visibleArticles}
          visibleSearchHits={visibleSearchHits}
          articleBySlug={articleBySlug}
          loadMoreRef={loadMoreRef}
          onResetFilters={resetFilters}
          onLoadMore={() => setVisibleCount((prev) => Math.min(prev + pageSize, totalCount))}
        />
      </div>

      <PopularTagsSidebar
        tags={popularTags}
        selectedTag={selectedTag}
        onSelectTag={handleTagSelect}
      />
    </div>
  );
}
