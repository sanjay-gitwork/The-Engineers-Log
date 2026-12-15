import { Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TagMeta } from "@/types/article";

interface PopularTagsSidebarProps {
  tags: TagMeta[];
  selectedTag: string;
  onSelectTag: (tagSlug: string) => void;
}

/**
 * Right sticky rail on desktop (xl+) rendering popular tag filter buttons.
 */
export function PopularTagsSidebar({
  tags,
  selectedTag,
  onSelectTag,
}: PopularTagsSidebarProps) {
  return (
    <aside
      aria-label="Popular tags"
      className="min-w-0 space-y-6 md:hidden xl:sticky xl:top-24 xl:col-span-3 xl:block"
    >
      {tags.length > 0 && (
        <section aria-labelledby="sidebar-tags-heading" className="rounded-xl bg-surface p-5">
          <h2
            id="sidebar-tags-heading"
            className="inline-flex items-center gap-1.5 text-sm font-semibold tracking-tight text-fg"
          >
            <Hash className="h-4 w-4 text-accent" aria-hidden="true" />
            Popular Tags
          </h2>

          <div className="mt-3 flex flex-wrap gap-2.5">
            {tags.map((tag) => {
              const isActive = selectedTag === tag.slug;
              return (
                <button
                  key={tag.slug}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectTag(selectedTag === tag.slug ? "all" : tag.slug)}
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
  );
}
