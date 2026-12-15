import type * as React from "react";
import { RotateCcw } from "lucide-react";
import { ArticleListCard } from "@/components/articles/article-list-card";
import { Highlight } from "@/components/search/search-controls";
import type { SearchHit } from "@/lib/search/search-engine";
import type { ArticleSummary } from "@/types/article";

interface FeedResultsProps {
  feedTitle: string;
  trimmedQuery: string;
  query: string;
  totalCount: number;
  shownCount: number;
  remaining: number;
  hasMore: boolean;
  hasActiveFilters: boolean;
  visibleArticles: ArticleSummary[];
  visibleSearchHits: SearchHit[];
  articleBySlug: Map<string, ArticleSummary>;
  loadMoreRef: React.RefObject<HTMLDivElement | null>;
  onResetFilters: () => void;
  onLoadMore: () => void;
}

/**
 * Renders the filtered/searched article feed, empty state, and infinite-scroll footer.
 */
export function FeedResults({
  feedTitle,
  trimmedQuery,
  query,
  totalCount,
  shownCount,
  remaining,
  hasMore,
  hasActiveFilters,
  visibleArticles,
  visibleSearchHits,
  articleBySlug,
  loadMoreRef,
  onResetFilters,
  onLoadMore,
}: FeedResultsProps) {
  return (
    <section aria-labelledby="feed-heading">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 id="feed-heading" className="text-xl font-bold tracking-tight text-fg">
            {feedTitle}
          </h1>
          <p className="mt-0.5 font-mono text-xs text-fg-subtle">
            {trimmedQuery
              ? `${totalCount} ${totalCount === 1 ? "result" : "results"} for “${trimmedQuery}”`
              : `Showing ${shownCount} of ${totalCount} ${totalCount === 1 ? "article" : "articles"}`}
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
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
              onClick={onResetFilters}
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
                        date={doc.date}
                        updated={summary?.updated}
                        readingTimeText={doc.readingTimeText}
                        title={<Highlight text={doc.title} query={query} />}
                        description={<Highlight text={snippet} query={query} />}
                        tags={doc.tags}
                        renderTag={(tag) => <Highlight text={tag} query={query} />}
                        series={summary?.series}
                        showBookmark
                        authorPosition="none"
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
                      date={article.date}
                      updated={article.updated}
                      readingTimeText={article.readingTime.text}
                      title={article.title}
                      description={article.description}
                      tags={article.tags}
                      series={article.series}
                      showBookmark
                      authorPosition="none"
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
                onClick={onLoadMore}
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
  );
}
