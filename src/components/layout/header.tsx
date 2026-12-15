"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Terminal } from "lucide-react";
import { siteConfig } from "@/config/site";
import { CategoriesMegamenu } from "@/components/layout/categories-megamenu";
import { MobileSideNav } from "@/components/layout/mobile-side-nav";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { ViewCounts } from "@/lib/feed-views";
import { cn } from "@/lib/utils";
import type { CategoryMeta } from "@/types/article";

/**
 * Sticky site header coordinating desktop navigation, megamenu, and mobile drawer.
 */
export function Header({
  categories,
  discoverCounts,
}: {
  categories: CategoryMeta[];
  discoverCounts?: ViewCounts;
}) {
  const pathname = usePathname();
  const [sideNavOpen, setSideNavOpen] = React.useState(false);
  const [activeDiscoverView, setActiveDiscoverView] = React.useState<string>("latest");

  React.useEffect(() => {
    setSideNavOpen(false);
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
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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

            <CategoriesMegamenu
              categories={categories}
              pathname={pathname}
              isCategoriesActive={isCategoriesActive}
            />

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
          </div>
        </div>
      </header>

      <MobileSideNav
        open={sideNavOpen}
        onClose={() => setSideNavOpen(false)}
        pathname={pathname}
        categories={categories}
        discoverCounts={discoverCounts}
        activeDiscoverView={activeDiscoverView}
        onSelectDiscoverView={setActiveDiscoverView}
      />
    </>
  );
}
