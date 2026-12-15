"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, FolderKanban } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CategoryMeta } from "@/types/article";

interface CategoriesMegamenuProps {
  categories: CategoryMeta[];
  pathname: string;
  isCategoriesActive: boolean;
}

/**
 * Desktop-only Categories dropdown button and 4-column megamenu panel.
 */
export function CategoriesMegamenu({
  categories,
  pathname,
  isCategoriesActive,
}: CategoriesMegamenuProps) {
  const [megaMenuOpen, setMegaMenuOpen] = React.useState(false);
  const megaMenuRef = React.useRef<HTMLDivElement>(null);
  const closeTimerRef = React.useRef<number | null>(null);
  const openedByHoverRef = React.useRef(false);

  const clearCloseTimer = React.useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openByHover = React.useCallback(() => {
    clearCloseTimer();
    setMegaMenuOpen((prev) => {
      if (!prev) {
        openedByHoverRef.current = true;
      }
      return true;
    });
  }, [clearCloseTimer]);

  const scheduleClose = React.useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      openedByHoverRef.current = false;
      setMegaMenuOpen(false);
    }, 120);
  }, [clearCloseTimer]);

  const handleMegaMenuButtonClick = () => {
    clearCloseTimer();
    if (megaMenuOpen && openedByHoverRef.current) {
      // Hover already opened the menu; clicking pins it open instead of closing it
      openedByHoverRef.current = false;
      return;
    }
    openedByHoverRef.current = false;
    setMegaMenuOpen((prev) => !prev);
  };

  const handleMegaMenuBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(nextFocused)) {
      clearCloseTimer();
      openedByHoverRef.current = false;
      setMegaMenuOpen(false);
    }
  };

  React.useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  React.useEffect(() => {
    setMegaMenuOpen(false);
    openedByHoverRef.current = false;
  }, [pathname]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMegaMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(e.target as Node)) {
        setMegaMenuOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  return (
    <div
      ref={megaMenuRef}
      onMouseEnter={openByHover}
      onMouseLeave={scheduleClose}
      onBlur={handleMegaMenuBlur}
    >
      <button
        type="button"
        onClick={handleMegaMenuButtonClick}
        aria-expanded={megaMenuOpen}
        aria-controls="desktop-categories-megamenu"
        aria-haspopup="true"
        className={cn(
          "relative inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors after:absolute after:inset-x-0 after:top-full after:h-4 after:content-['']",
          isCategoriesActive || megaMenuOpen
            ? "bg-surface text-fg"
            : "text-fg-muted hover:bg-surface/70 hover:text-fg",
        )}
      >
        <span>Categories</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", megaMenuOpen && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {megaMenuOpen && (
        <div
          id="desktop-categories-megamenu"
          role="region"
          aria-label="Categories megamenu"
          className="pointer-events-none absolute inset-x-0 top-full z-50 hidden md:block"
        >
          <div className="mx-auto max-w-5xl px-4 pt-2">
            <div className="pointer-events-auto max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-xl border border-border bg-surface-elevated p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                  <FolderKanban className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  All Categories &amp; Subcategories
                </span>
                <Link
                  href="/categories"
                  onClick={() => setMegaMenuOpen(false)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  View all categories →
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-4">
                {categories.map((category) => {
                  const isCatActive =
                    pathname === `/category/${category.slug}` ||
                    pathname.startsWith(`/category/${category.slug}/`);

                  return (
                    <div key={category.slug} className="min-w-0">
                      <Link
                        href={`/category/${category.slug}`}
                        onClick={() => setMegaMenuOpen(false)}
                        className={cn(
                          "flex items-center justify-between gap-2 border-b border-border pb-1.5 text-sm font-semibold transition-colors hover:text-accent",
                          isCatActive ? "text-accent" : "text-fg",
                        )}
                      >
                        <span className="truncate">{category.name}</span>
                        <span className="shrink-0 font-mono text-xs font-normal text-fg-subtle">
                          {category.count}
                        </span>
                      </Link>

                      {category.subcategories.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {category.subcategories.map((sub) => {
                            const isSubActive =
                              pathname === `/category/${category.slug}/${sub.slug}`;

                            return (
                              <li key={sub.slug}>
                                <Link
                                  href={`/category/${category.slug}/${sub.slug}`}
                                  onClick={() => setMegaMenuOpen(false)}
                                  className={cn(
                                    "inline-block rounded-md px-2 py-0.5 text-xs transition-colors",
                                    isSubActive
                                      ? "bg-accent-muted font-medium text-accent"
                                      : "bg-surface text-fg-muted hover:bg-surface/80 hover:text-accent",
                                  )}
                                >
                                  {sub.name}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
