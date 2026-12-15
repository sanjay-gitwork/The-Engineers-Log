import { DISCOVER_ITEMS } from "@/components/navigation/discover-items";
import type { ViewCounts, ViewFilter } from "@/lib/feed-views";
import { cn } from "@/lib/utils";

interface MobileDiscoverBarProps {
  activeView: ViewFilter;
  viewCounts: ViewCounts;
  onSelectView: (view: ViewFilter) => void;
}

/**
 * Compact horizontal Discover view selector shown only on mobile (< md).
 */
export function MobileDiscoverBar({
  activeView,
  viewCounts,
  onSelectView,
}: MobileDiscoverBarProps) {
  return (
    <nav
      aria-label="Discover reading views"
      className="mb-4 flex flex-wrap items-center gap-1.5 md:hidden"
    >
      {DISCOVER_ITEMS.map(({ id, label, icon: Icon }) => {
        const isActive = activeView === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectView(id)}
            aria-pressed={isActive}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
              isActive
                ? "bg-accent-muted text-accent"
                : "bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
            <span
              className={cn(
                "font-mono tabular-nums",
                isActive ? "text-accent" : "text-fg-subtle",
              )}
            >
              {viewCounts[id]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
