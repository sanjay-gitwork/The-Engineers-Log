import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DISCOVER_ITEMS } from "@/components/navigation/discover-items";
import type { ViewCounts, ViewFilter } from "@/lib/feed-views";
import { cn } from "@/lib/utils";
import type { CategoryMeta } from "@/types/article";

interface HomeSidebarProps {
  activeView: ViewFilter;
  viewCounts: ViewCounts;
  onSelectView: (view: ViewFilter) => void;
  categories: CategoryMeta[];
  selectedCategory: string;
  activeCategory: CategoryMeta | null;
  totalArticlesCount: number;
  onSelectCategory: (categorySlug: string) => void;
}

/**
 * Left sticky rail on desktop/tablet displaying Discover reading views and Category filters.
 */
export function HomeSidebar({
  activeView,
  viewCounts,
  onSelectView,
  categories,
  selectedCategory,
  activeCategory,
  totalArticlesCount,
  onSelectCategory,
}: HomeSidebarProps) {
  return (
    <aside
      aria-label="Reading views and categories"
      className="hidden min-w-0 space-y-5 md:sticky md:top-24 md:col-span-4 md:block xl:col-span-3"
    >
      <section aria-labelledby="left-views-heading" className="rounded-xl bg-surface p-4">
        <h2
          id="left-views-heading"
          className="px-2.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle"
        >
          Discover
        </h2>

        <nav aria-label="Filter articles by reading view" className="mt-2">
          <ul className="flex flex-wrap gap-1 md:flex-col md:gap-0.5">
            {DISCOVER_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeView === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectView(id)}
                    aria-pressed={isActive}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
                      isActive
                        ? "bg-accent-muted font-medium text-accent"
                        : "text-fg-muted hover:bg-surface-elevated hover:text-fg",
                    )}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </span>

                    <span
                      className={cn(
                        "shrink-0 font-mono text-xs tabular-nums",
                        isActive ? "text-accent" : "text-fg-subtle",
                      )}
                    >
                      {viewCounts[id]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </section>

      <section aria-labelledby="left-categories-heading" className="rounded-xl bg-surface p-4">
        <div className="flex items-center justify-between gap-2 px-2.5">
          <h2
            id="left-categories-heading"
            className="text-xs font-semibold uppercase tracking-wider text-fg-subtle"
          >
            Categories
          </h2>

          {selectedCategory !== "all" && (
            <button
              type="button"
              onClick={() => onSelectCategory("all")}
              aria-label="Clear category filter"
              className="text-xs font-medium text-accent hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <nav aria-label="Filter articles by category" className="mt-2">
          <ul className="flex flex-wrap gap-1 md:flex-col md:gap-0.5">
            <li>
              <button
                type="button"
                onClick={() => onSelectCategory("all")}
                aria-pressed={selectedCategory === "all"}
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
                  selectedCategory === "all"
                    ? "bg-accent-muted font-medium text-accent"
                    : "text-fg-muted hover:bg-surface-elevated hover:text-fg",
                )}
              >
                <span className="truncate">All Topics</span>
                <span
                  className={cn(
                    "shrink-0 font-mono text-xs tabular-nums",
                    selectedCategory === "all" ? "text-accent" : "text-fg-subtle",
                  )}
                >
                  {totalArticlesCount}
                </span>
              </button>
            </li>

            {categories.map((category) => {
              const isActive = selectedCategory === category.slug;

              return (
                <li key={category.slug}>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectCategory(
                        selectedCategory === category.slug ? "all" : category.slug,
                      )
                    }
                    aria-pressed={isActive}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
                      isActive
                        ? "bg-accent-muted font-medium text-accent"
                        : "text-fg-muted hover:bg-surface-elevated hover:text-fg",
                    )}
                  >
                    <span className="truncate">{category.name}</span>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-xs tabular-nums",
                        isActive ? "text-accent" : "text-fg-subtle",
                      )}
                    >
                      {category.count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {activeCategory && (
          <div className="mt-3 px-2.5 text-xs">
            <p className="leading-relaxed text-fg-muted">{activeCategory.description}</p>
            <Link
              href={`/category/${activeCategory.slug}`}
              className="mt-1.5 inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              Open {activeCategory.name} archive
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </aside>
  );
}
