import Link from "next/link";
import { formatDate } from "@/lib/utils";
import type { ArticleSummary } from "@/types/article";

interface RelatedReadingSectionProps {
  categorySlug: string;
  related: ArticleSummary[];
}

/**
 * Displays up to 3 related articles in the article detail side rail.
 */
export function RelatedReadingSection({
  categorySlug,
  related,
}: RelatedReadingSectionProps) {
  if (related.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl bg-surface/60 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
          Related Reading
        </h2>
        <Link
          href={`/category/${categorySlug}`}
          className="text-xs font-medium text-accent hover:underline"
        >
          More →
        </Link>
      </div>

      <ul className="mt-4 space-y-4">
        {related.map((item) => (
          <li
            key={item.slug}
            className="border-t border-border pt-3.5 first:border-t-0 first:pt-0"
          >
            <Link href={`/articles/${item.slug}`} className="group block">
              <span className="font-mono text-xs font-medium text-accent">{item.category}</span>
              <h3 className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-fg transition-colors group-hover:text-accent">
                {item.title}
              </h3>
              <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-muted">
                {item.description}
              </p>
              <p className="mt-1.5 text-xs text-fg-subtle">
                {formatDate(item.date, "short")} · {item.readingTime.text}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
