import Link from "next/link";
import { ArrowUpRight, Clock, Layers } from "lucide-react";
import { ArticleCover } from "@/components/ui/article-cover";
import { BookmarkIndicator } from "@/components/articles/bookmark-indicator";
import { formatDate, cn } from "@/lib/utils";
import type { ArticleSummary } from "@/types/article";

interface ArticleCardProps {
  article: ArticleSummary;
  variant?: "featured" | "standard";
  priority?: boolean;
}

export function ArticleCard({
  article,
  variant = "standard",
  priority = false,
}: ArticleCardProps) {
  const isFeatured = variant === "featured";

  return (
    <article
      className={cn(
        "group flex flex-col justify-between rounded-xl bg-surface p-3.5 transition-colors hover:bg-surface-hover",
        isFeatured && "md:p-5",
      )}
    >
      <div>
        <Link
          href={`/articles/${article.slug}`}
          className="hidden focus-visible:rounded-xl sm:block"
        >
          <ArticleCover
            src={article.cover}
            alt={article.coverAlt}
            category={article.category}
            title={article.title}
            priority={priority}
            aspectClassName={isFeatured ? "aspect-[16/9]" : "aspect-[16/10]"}
          />
        </Link>

        <div className="flex items-center justify-between gap-2 text-xs sm:mt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/category/${article.categorySlug}`}
              className="inline-flex items-center rounded-md bg-surface-elevated px-2.5 py-0.5 font-medium text-accent transition-colors hover:text-fg"
            >
              {article.category}
            </Link>
            {article.subcategory && article.subcategorySlug && (
              <Link
                href={`/category/${article.categorySlug}/${article.subcategorySlug}`}
                className="inline-flex items-center rounded-md bg-surface-elevated px-2 py-0.5 font-medium text-fg-muted transition-colors hover:text-fg"
              >
                {article.subcategory}
              </Link>
            )}
          </div>
          <div className="flex items-center gap-1.5 empty:hidden">
            {article.series && (
              <span
                title={`${article.series.name} · Part ${article.series.part}`}
                className="hidden items-center gap-1 rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-xs font-medium text-fg-muted sm:inline-flex"
              >
                <Layers className="h-2.5 w-2.5 text-accent" aria-hidden="true" />
                Part {article.series.part}
              </span>
            )}
            <BookmarkIndicator slug={article.slug} />
          </div>
        </div>

        <h3
          className={cn(
            "mt-2.5 font-semibold tracking-tight text-fg transition-colors group-hover:text-accent",
            isFeatured ? "text-xl leading-snug" : "text-base leading-snug",
          )}
        >
          <Link href={`/articles/${article.slug}`} className="inline-flex items-start gap-1">
            <span className="line-clamp-2">{article.title}</span>
            <ArrowUpRight
              className="mt-1 h-4 w-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
              aria-hidden="true"
            />
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-fg-muted">
          {article.description}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-fg-subtle sm:mt-5">
        <div className="flex items-center gap-2">
          <Link
            href={`/author/${article.authorSlug}`}
            className="hidden font-medium text-fg-muted transition-colors hover:text-accent sm:inline"
          >
            {article.author}
          </Link>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <time dateTime={article.date}>{formatDate(article.date, "short")}</time>
        </div>
        <span className="hidden items-center gap-1 sm:inline-flex">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {article.readingTime.text}
        </span>
      </div>
    </article>
  );
}
