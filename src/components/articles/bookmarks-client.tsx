"use client";

import * as React from "react";
import Link from "next/link";
import { Bookmark, Clock, History, Trash2 } from "lucide-react";
import {
  getBookmarkedArticles,
  getRecentlyViewedArticles,
  removeBookmark,
  subscribeReaderStorage,
  type StoredArticleMeta,
} from "@/lib/storage/reader-state";
import { formatDate } from "@/lib/utils";

interface BookmarksClientProps {
  publishedArticles?: StoredArticleMeta[];
}

/**
 * Displays locally saved bookmarks and recent reading history, reconciling
 * snapshots against currently published articles to prevent stale metadata or 404s.
 */
export function BookmarksClient({ publishedArticles = [] }: BookmarksClientProps) {
  const [bookmarks, setBookmarks] = React.useState<StoredArticleMeta[]>([]);
  const [recent, setRecent] = React.useState<StoredArticleMeta[]>([]);
  const [mounted, setMounted] = React.useState(false);

  const publishedMap = React.useMemo(() => {
    const map = new Map<string, StoredArticleMeta>();
    for (const article of publishedArticles) {
      map.set(article.slug, article);
    }
    return map;
  }, [publishedArticles]);

  React.useEffect(() => {
    const sync = () => {
      setBookmarks(getBookmarkedArticles());
      setRecent(getRecentlyViewedArticles());
    };

    sync();
    setMounted(true);
    return subscribeReaderStorage(sync);
  }, []);

  const resolvedBookmarks = React.useMemo(
    () =>
      bookmarks.map((item) => {
        const live = publishedMap.get(item.slug);
        return {
          item: live ?? item,
          available: Boolean(live),
        };
      }),
    [bookmarks, publishedMap],
  );

  const resolvedRecent = React.useMemo(
    () =>
      recent
        .map((item) => publishedMap.get(item.slug))
        .filter((item): item is StoredArticleMeta => Boolean(item)),
    [recent, publishedMap],
  );

  if (!mounted) {
    return (
      <div className="rounded-xl bg-surface p-8 text-sm text-fg-muted">
        Loading your saved reading list...
      </div>
    );
  }

  return (
    <div className="space-y-14">
      <section aria-labelledby="saved-heading">
        <div className="mb-5 flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 id="saved-heading" className="text-xl font-semibold text-fg">
            Saved Bookmarks ({resolvedBookmarks.length})
          </h2>
        </div>

        {resolvedBookmarks.length === 0 ? (
          <div className="rounded-xl bg-surface p-10 text-center">
            <p className="text-sm font-medium text-fg">No saved articles yet.</p>
            <p className="mt-1 text-xs text-fg-muted">
              Click “Bookmark” on any article to save it locally in your browser.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-fg"
            >
              Explore articles
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {resolvedBookmarks.map(({ item, available }) => (
              <li
                key={item.slug}
                className="flex flex-col justify-between rounded-xl bg-surface p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    {available ? (
                      <Link
                        href={`/category/${item.categorySlug}`}
                        className="font-medium text-accent hover:underline"
                      >
                        {item.category}
                      </Link>
                    ) : (
                      <span className="rounded bg-surface-elevated px-2 py-0.5 font-mono text-fg-subtle">
                        Unavailable
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeBookmark(item.slug)}
                      aria-label={`Remove ${item.title} from bookmarks`}
                      className="rounded-md p-1 text-fg-subtle hover:bg-surface hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <h3 className="mt-2 font-semibold text-fg">
                    {available ? (
                      <Link href={`/articles/${item.slug}`} className="hover:text-accent">
                        {item.title}
                      </Link>
                    ) : (
                      <span className="text-fg-muted">{item.title}</span>
                    )}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg-muted">
                    {available
                      ? item.description
                      : "This article has been removed or is no longer published."}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-fg-subtle">
                  <span>
                    {item.author} · {formatDate(item.date, "short")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {item.readingTimeText}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-heading">
        <div className="mb-5 flex items-center gap-2">
          <History className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 id="recent-heading" className="text-xl font-semibold text-fg">
            Recently Viewed ({resolvedRecent.length})
          </h2>
        </div>

        {resolvedRecent.length === 0 ? (
          <p className="text-sm text-fg-muted">
            Articles you read will appear here automatically for quick resumption.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl bg-surface">
            {resolvedRecent.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/articles/${item.slug}`}
                  className="flex flex-col justify-between gap-2 px-5 py-4 transition-colors hover:bg-surface sm:flex-row sm:items-center"
                >
                  <div>
                    <span className="text-xs font-medium text-accent">{item.category}</span>
                    <p className="mt-0.5 text-sm font-semibold text-fg">{item.title}</p>
                  </div>
                  <span className="shrink-0 text-xs text-fg-subtle">
                    {item.readingTimeText} · {formatDate(item.date, "short")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
