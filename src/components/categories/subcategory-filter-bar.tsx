import Link from "next/link";
import { cn } from "@/lib/utils";
import type { CategoryMeta } from "@/types/article";

interface SubcategoryFilterBarProps {
  category: CategoryMeta;
  activeSubcategorySlug?: string;
}

/**
 * Horizontal pill bar for switching between All and individual subcategories within a category.
 */
export function SubcategoryFilterBar({
  category,
  activeSubcategorySlug,
}: SubcategoryFilterBarProps) {
  const isAllActive = !activeSubcategorySlug;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {isAllActive ? (
        <span className="rounded-lg border border-accent bg-accent px-3 py-1 text-xs font-medium text-accent-fg">
          All ({category.count})
        </span>
      ) : (
        <Link
          href={`/category/${category.slug}`}
          className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
        >
          All {category.name}
        </Link>
      )}

      {category.subcategories.map((sub) => {
        const active = sub.slug === activeSubcategorySlug;
        return (
          <Link
            key={sub.slug}
            href={`/category/${category.slug}/${sub.slug}`}
            className={cn(
              "rounded-lg border px-3 py-1 text-xs font-medium transition-colors",
              active
                ? "border-accent bg-accent text-accent-fg"
                : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
            )}
          >
            {sub.name} ({sub.count})
          </Link>
        );
      })}
    </div>
  );
}
