import * as React from "react";
import Link from "next/link";
import { Clock, Layers, Tag } from "lucide-react";
import { BookmarkIndicator } from "@/components/articles/bookmark-indicator";
import { formatDate } from "@/lib/utils";
import type { ArticleSeries } from "@/types/article";

export interface ArticleListCardProps {
  slug: string;
  category: string;
  subcategory?: string;
  author: string;
  date: string;
  updated?: string;
  readingTimeText: string;
  title: React.ReactNode;
  description: React.ReactNode;
  tags: string[];
  renderTag?: (tag: string) => React.ReactNode;
  series?: ArticleSeries;
  showBookmark?: boolean;
  authorPosition?: "top" | "bottom-right";
  headingLevel?: "h2" | "h3";
}

export function ArticleListCard({
  slug,
  category,
  subcategory,
  author,
  date,
  updated,
  readingTimeText,
  title,
  description,
  tags,
  renderTag,
  series,
  showBookmark = false,
  authorPosition = "top",
  headingLevel = "h2",
}: ArticleListCardProps) {
  const Heading = headingLevel;
  const isUpdated = Boolean(updated && updated !== date);
  const displayDate = updated || date;
  const showAuthorBottom = authorPosition === "bottom-right";

  return (
    <Link
      href={`/articles/${slug}`}
      className="group block rounded-xl bg-surface p-4 transition-colors hover:bg-surface-hover sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-subtle">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-accent">{category}</span>
          {subcategory && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-fg-muted">{subcategory}</span>
            </>
          )}
          {!showAuthorBottom && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline">{author}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <time dateTime={displayDate}>{formatDate(displayDate, "short")}</time>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {readingTimeText}
          </span>
        </div>

        {(isUpdated || series || showBookmark) && (
          <div className="flex items-center gap-1.5 empty:hidden">
            {isUpdated && (
              <span className="hidden items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-normal text-amber-600 dark:text-amber-400 sm:inline-flex">
                Updated
              </span>
            )}
            {series && (
              <span
                title={`${series.name} · Part ${series.part}`}
                className="hidden items-center gap-1 rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-xs font-medium text-fg-muted sm:inline-flex"
              >
                <Layers className="h-2.5 w-2.5 text-accent" aria-hidden="true" />
                Part {series.part}
              </span>
            )}
            {showBookmark && <BookmarkIndicator slug={slug} />}
          </div>
        )}
      </div>

      <Heading className="mt-2 text-base font-semibold text-fg transition-colors group-hover:text-accent sm:text-lg">
        {title}
      </Heading>

      <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{description}</p>

      {(tags.length > 0 || showAuthorBottom) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag, idx) => (
                <span
                  key={tag}
                  className={
                    idx >= 3
                      ? "hidden items-center gap-1 rounded bg-surface-elevated px-2 py-0.5 text-xs text-fg-subtle sm:inline-flex"
                      : "inline-flex items-center gap-1 rounded bg-surface-elevated px-2 py-0.5 text-xs text-fg-subtle"
                  }
                >
                  <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                  {renderTag ? renderTag(tag) : tag}
                </span>
              ))}
            </div>
          )}

          {showAuthorBottom && (
            <span className="ml-auto hidden shrink-0 text-xs font-medium text-fg-muted sm:inline">
              {author}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
