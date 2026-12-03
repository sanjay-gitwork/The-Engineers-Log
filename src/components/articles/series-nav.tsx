import Link from "next/link";
import { Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArticleSummary } from "@/types/article";

interface SeriesNavProps {
  seriesName: string;
  currentSlug: string;
  currentPart: number;
  articles: ArticleSummary[];
}

export function SeriesNav({
  seriesName,
  currentSlug,
  currentPart,
  articles,
}: SeriesNavProps) {
  if (articles.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={`${seriesName} series navigation`}
      className="no-print mt-7 rounded-xl bg-surface/70 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider text-fg">
            Series: {seriesName}
          </span>
        </div>
        <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-xs font-medium text-accent">
          Part {currentPart} of {articles.length}
        </span>
      </div>

      <ol className="mt-3 space-y-1.5">
        {articles.map((item, idx) => {
          const isCurrent = item.slug === currentSlug;
          const partNum = item.series?.part ?? idx + 1;

          return (
            <li key={item.slug}>
              {isCurrent ? (
                <div
                  aria-current="page"
                  className="flex min-w-0 items-center gap-2.5 rounded-lg bg-accent-muted px-3 py-2 text-sm font-medium text-accent"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-xs font-semibold text-accent-fg">
                    {partNum}
                  </span>
                  <span className="truncate">{item.title}</span>
                </div>
              ) : (
                <Link
                  href={`/articles/${item.slug}`}
                  className={cn(
                    "flex min-w-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-fg-muted transition-colors hover:bg-surface-elevated hover:text-fg",
                  )}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-elevated font-mono text-xs font-medium text-fg-subtle">
                    {partNum}
                  </span>
                  <span className="truncate">{item.title}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
