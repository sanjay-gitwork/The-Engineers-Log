import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ArticleSummary } from "@/types/article";

interface ArticlePaginationProps {
  prev: ArticleSummary | null;
  next: ArticleSummary | null;
}

/**
 * Previous and Next article navigation cards displayed below the article body.
 */
export function ArticlePagination({ prev, next }: ArticlePaginationProps) {
  if (!prev && !next) {
    return null;
  }

  return (
    <nav
      aria-label="Article pagination"
      className="no-print mt-10 grid gap-4 border-t border-border pt-8 sm:grid-cols-2"
    >
      {prev ? (
        <Link
          href={`/articles/${prev.slug}`}
          className="group rounded-xl bg-surface p-4 transition-colors hover:bg-surface-hover"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-subtle">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous Article
          </span>
          <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-fg group-hover:text-accent">
            {prev.title}
          </p>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg-muted">
            {prev.description}
          </p>
        </Link>
      ) : (
        <div />
      )}

      {next && (
        <Link
          href={`/articles/${next.slug}`}
          className="group rounded-xl bg-surface p-4 transition-colors hover:bg-surface-hover sm:text-right"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-subtle sm:justify-end">
            Next Article
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-fg group-hover:text-accent">
            {next.title}
          </p>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg-muted">
            {next.description}
          </p>
        </Link>
      )}
    </nav>
  );
}
