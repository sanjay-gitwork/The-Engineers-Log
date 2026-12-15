import Link from "next/link";
import { ArrowRight, Hash, Rss } from "lucide-react";
import { RelatedReadingSection } from "@/components/articles/related-reading";
import type { ArticleSummary } from "@/types/article";

interface ArticleRightRailProps {
  categorySlug: string;
  tagSlugs: Array<{ name: string; slug: string }>;
  related: ArticleSummary[];
}

/**
 * Desktop right sticky rail showing article tags, related reading, and RSS subscription card.
 */
export function ArticleRightRail({
  categorySlug,
  tagSlugs,
  related,
}: ArticleRightRailProps) {
  return (
    <aside
      aria-label="Article tags and related reading"
      className="no-print min-w-0 space-y-6 md:hidden xl:sticky xl:top-24 xl:col-span-3 xl:block"
    >
      <div className="hidden rounded-xl bg-surface/60 p-5 xl:block">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Tags</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tagSlugs.map((tag) => (
            <Link
              key={tag.slug}
              href={`/tag/${tag.slug}`}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-xs text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
            >
              <Hash className="h-3 w-3 text-accent" aria-hidden="true" />
              {tag.name}
            </Link>
          ))}
        </div>
      </div>

      <RelatedReadingSection categorySlug={categorySlug} related={related} />

      <div className="rounded-xl bg-surface/40 p-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-fg">
          <Rss className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Subscribe via RSS
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
          Follow new engineering essays directly in your feed reader without noise.
        </p>
        <a
          href="/rss.xml"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          Open RSS Feed <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}
