"use client";

import * as React from "react";
import Link from "next/link";
import { Bookmark, Compass, FolderKanban, Info, Rss, Terminal, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { DISCOVER_ITEMS } from "@/components/navigation/discover-items";
import type { ViewCounts } from "@/lib/feed-views";
import { cn } from "@/lib/utils";
import type { CategoryMeta } from "@/types/article";

interface MobileSideNavProps {
  open: boolean;
  onClose: () => void;
  pathname: string;
  categories: CategoryMeta[];
  discoverCounts?: ViewCounts;
  activeDiscoverView: string;
  onSelectDiscoverView: (viewId: string) => void;
}

/**
 * Mobile right-docked slide-over navigation drawer with Discover views and categories.
 */
export function MobileSideNav({
  open,
  onClose,
  pathname,
  categories,
  discoverCounts,
  activeDiscoverView,
  onSelectDiscoverView,
}: MobileSideNavProps) {
  const drawerRef = React.useRef<HTMLElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusables = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile side navigation"
    >
      <div
        className="fixed inset-0 bg-bg/70 backdrop-blur-sm"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        ref={drawerRef}
        id="side-nav-drawer"
        className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-l border-border bg-bg shadow-2xl"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/" onClick={onClose} className="flex min-w-0 items-center gap-2 text-fg">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-semibold tracking-tight">{siteConfig.name}</span>
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close side navigation menu"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted transition-colors hover:text-fg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Mobile side navigation links" className="flex-1 overflow-y-auto px-3 py-4">
          <div>
            <div className="mb-2 flex items-center px-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                <Compass className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Discover
              </span>
            </div>

            <ul className="space-y-0.5">
              {DISCOVER_ITEMS.map(({ id, label, href, icon: Icon }) => {
                const isDiscoverActive = pathname === "/" && activeDiscoverView === id;
                return (
                  <li key={id}>
                    <Link
                      href={href}
                      onClick={(e) => {
                        if (pathname === "/") {
                          e.preventDefault();
                        }
                        onSelectDiscoverView(id);
                        window.dispatchEvent(
                          new CustomEvent("engineers-log:set-view", { detail: id }),
                        );
                        onClose();
                      }}
                      className={cn(
                        "flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                        isDiscoverActive
                          ? "bg-accent-muted font-medium text-accent"
                          : "text-fg-muted hover:bg-surface hover:text-fg",
                      )}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </span>
                      {discoverCounts && (
                        <span
                          className={cn(
                            "shrink-0 font-mono text-xs tabular-nums",
                            isDiscoverActive ? "text-accent" : "text-fg-subtle",
                          )}
                        >
                          {discoverCounts[id]}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-3 flex items-center justify-between px-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                <FolderKanban className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Categories
              </span>
              <Link
                href="/categories"
                onClick={onClose}
                className="text-xs font-medium text-accent hover:underline"
              >
                All →
              </Link>
            </div>

            <ul className="space-y-2.5">
              {categories.map((category) => {
                const isCatActive = pathname === `/category/${category.slug}`;

                return (
                  <li key={category.slug} className="rounded-xl bg-surface p-2.5">
                    <Link
                      href={`/category/${category.slug}`}
                      onClick={onClose}
                      className={cn(
                        "flex items-center justify-between gap-2 text-sm font-semibold transition-colors hover:text-accent",
                        isCatActive ? "text-accent" : "text-fg",
                      )}
                    >
                      <span className="truncate">{category.name}</span>
                      <span className="shrink-0 font-mono text-xs font-normal text-fg-subtle">
                        {category.count}
                      </span>
                    </Link>

                    {category.subcategories.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {category.subcategories.map((sub) => {
                          const isSubActive =
                            pathname === `/category/${category.slug}/${sub.slug}`;

                          return (
                            <Link
                              key={sub.slug}
                              href={`/category/${category.slug}/${sub.slug}`}
                              onClick={onClose}
                              className={cn(
                                "rounded-md border px-2 py-0.5 text-xs transition-colors",
                                isSubActive
                                  ? "border-accent bg-accent-muted font-medium text-accent"
                                  : "border-border bg-surface-elevated text-fg-muted hover:border-border-strong hover:text-fg",
                              )}
                            >
                              {sub.name}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-5 space-y-1 border-t border-border pt-4">
            <Link
              href="/bookmarks"
              onClick={onClose}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname.startsWith("/bookmarks")
                  ? "bg-accent-muted text-accent"
                  : "text-fg-muted hover:bg-surface hover:text-fg",
              )}
            >
              <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Bookmarks</span>
            </Link>
            <Link
              href="/about"
              onClick={onClose}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                pathname.startsWith("/about")
                  ? "bg-accent-muted text-accent"
                  : "text-fg-muted hover:bg-surface hover:text-fg",
              )}
            >
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>About</span>
            </Link>
          </div>
        </nav>

        <div className="flex shrink-0 items-center justify-between border-t border-border px-4 py-3 text-xs text-fg-muted">
          <a
            href="/rss.xml"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 font-medium hover:text-fg"
          >
            <Rss className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            RSS Feed
          </a>
          <ThemeToggle />
        </div>
      </aside>
    </div>
  );
}
