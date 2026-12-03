"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  Compass,
  FolderKanban,
  Info,
  Menu,
  RefreshCw,
  Rss,
  Sparkles,
  Terminal,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  DISCOVER_VIEW_DEFINITIONS,
  type ViewCounts,
  type ViewFilter,
} from "@/lib/feed-views";
import { cn } from "@/lib/utils";
import type { CategoryMeta } from "@/types/article";

const VIEW_ICONS: Record<ViewFilter, LucideIcon> = {
  latest: Sparkles,
  "quick-look": Zap,
  "deep-dive": BookOpen,
  "recently-updated": RefreshCw,
};

const DISCOVER_ITEMS = DISCOVER_VIEW_DEFINITIONS.map((item) => ({
  ...item,
  icon: VIEW_ICONS[item.id],
}));

export function Header({
  categories,
  discoverCounts,
}: {
  categories: CategoryMeta[];
  discoverCounts?: ViewCounts;
}) {
  const pathname = usePathname();
  const [sideNavOpen, setSideNavOpen] = React.useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = React.useState(false);
  const [activeDiscoverView, setActiveDiscoverView] = React.useState<string>("latest");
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
    setSideNavOpen(false);
    setMegaMenuOpen(false);
    openedByHoverRef.current = false;
    if (pathname !== "/") return;
    const view = new URLSearchParams(window.location.search).get("view") ?? "latest";
    setActiveDiscoverView(view);
  }, [pathname]);

  React.useEffect(() => {
    const syncView = () => {
      if (window.location.pathname !== "/") return;
      const view = new URLSearchParams(window.location.search).get("view") ?? "latest";
      setActiveDiscoverView(view);
    };
    window.addEventListener("popstate", syncView);
    window.addEventListener("engineers-log:view-changed", syncView);
    return () => {
      window.removeEventListener("popstate", syncView);
      window.removeEventListener("engineers-log:view-changed", syncView);
    };
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSideNavOpen(false);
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

  React.useEffect(() => {
    if (!sideNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sideNavOpen]);

  const categoriesIndex = siteConfig.navigation.findIndex((item) => item.href === "/categories");
  const primaryPrefix =
    categoriesIndex >= 0
      ? siteConfig.navigation.slice(0, categoriesIndex)
      : siteConfig.navigation;
  const trailingNav =
    categoriesIndex >= 0 ? siteConfig.navigation.slice(categoriesIndex + 1) : [];
  const isCategoriesActive =
    pathname === "/categories" || pathname.startsWith("/category/");

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-screen-2xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSideNavOpen(true)}
              aria-label="Open side navigation menu"
              aria-expanded={sideNavOpen}
              aria-controls="side-nav-drawer"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted transition-colors hover:border-border-strong hover:text-fg md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="group flex min-w-0 items-center gap-2 text-fg focus-visible:rounded-md sm:gap-2.5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent transition-colors group-hover:border-border-strong">
                <Terminal className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
                {siteConfig.name}
              </span>
            </Link>
          </div>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {primaryPrefix.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-surface text-fg"
                      : "text-fg-muted hover:bg-surface/70 hover:text-fg",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}

            {/* Desktop-only Categories Megamenu */}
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
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    megaMenuOpen && "rotate-180",
                  )}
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
                  <div className="mx-auto max-w-4xl px-4 pt-2">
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

                      <div className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-3">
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

            {trailingNav.map((item) => {
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-surface text-fg"
                      : "text-fg-muted hover:bg-surface/70 hover:text-fg",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Side Navigation Drawer */}
      {sideNavOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile side navigation"
        >
          <div
            className="fixed inset-0 bg-bg/70 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => setSideNavOpen(false)}
          />

          <aside
            id="side-nav-drawer"
            className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-border bg-bg shadow-2xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
              <Link
                href="/"
                onClick={() => setSideNavOpen(false)}
                className="flex min-w-0 items-center gap-2 text-fg"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="truncate text-sm font-semibold tracking-tight">
                  {siteConfig.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setSideNavOpen(false)}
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
                            setActiveDiscoverView(id);
                            window.dispatchEvent(
                              new CustomEvent("engineers-log:set-view", { detail: id }),
                            );
                            setSideNavOpen(false);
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
                    onClick={() => setSideNavOpen(false)}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    All →
                  </Link>
                </div>

                <ul className="space-y-2.5">
                  {categories.map((category) => {
                    const isCatActive = pathname === `/category/${category.slug}`;

                    return (
                      <li
                        key={category.slug}
                        className="rounded-xl bg-surface p-2.5"
                      >
                        <Link
                          href={`/category/${category.slug}`}
                          onClick={() => setSideNavOpen(false)}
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
                                  onClick={() => setSideNavOpen(false)}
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
                  onClick={() => setSideNavOpen(false)}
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
                  onClick={() => setSideNavOpen(false)}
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
                onClick={() => setSideNavOpen(false)}
                className="inline-flex items-center gap-1.5 font-medium hover:text-fg"
              >
                <Rss className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                RSS Feed
              </a>
              <ThemeToggle />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
