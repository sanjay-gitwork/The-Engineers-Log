"use client";

import * as React from "react";
import { ChevronDown, List } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HeadingItem } from "@/types/article";

interface TableOfContentsProps {
  headings: HeadingItem[];
  variant?: "sidebar" | "mobile";
  title?: string;
  embedded?: boolean;
}

export function TableOfContents({
  headings,
  variant = "sidebar",
  title = "Sections",
  embedded = false,
}: TableOfContentsProps) {
  const [activeId, setActiveId] = React.useState<string>(headings[0]?.id ?? "");
  const [mobileExpanded, setMobileExpanded] = React.useState(false);

  React.useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    let rafId: number | null = null;

    const updateActiveHeading = () => {
      rafId = null;
      const offsetTop = 120;
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;

      if (atBottom) {
        const lastEl = elements[elements.length - 1];
        if (lastEl) {
          setActiveId(lastEl.id);
          return;
        }
      }

      let currentId = elements[0]?.id ?? "";
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= offsetTop) {
          currentId = el.id;
        } else {
          break;
        }
      }
      setActiveId(currentId);
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveHeading);
    };

    updateActiveHeading();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [headings]);

  if (headings.length === 0) {
    return null;
  }

  if (variant === "mobile") {
    return (
      <div className="no-print mb-8 rounded-xl border border-border bg-surface md:hidden">
        <button
          type="button"
          onClick={() => setMobileExpanded((prev) => !prev)}
          aria-expanded={mobileExpanded}
          className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-fg"
        >
          <span className="inline-flex items-center gap-2">
            <List className="h-4 w-4 text-accent" aria-hidden="true" />
            Table of Contents
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-fg-subtle transition-transform",
              mobileExpanded && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>

        {mobileExpanded && (
          <nav aria-label="Table of contents" className="border-t border-border px-4 py-3">
            <ul className="space-y-1.5 text-sm">
              {headings.map((heading) => (
                <li
                  key={heading.id}
                  style={{ paddingLeft: `${(heading.level - 2) * 0.75}rem` }}
                >
                  <a
                    href={`#${heading.id}`}
                    onClick={() => setMobileExpanded(false)}
                    className={cn(
                      "block py-1 transition-colors",
                      activeId === heading.id
                        ? "font-medium text-accent"
                        : "text-fg-muted hover:text-fg",
                    )}
                  >
                    {heading.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    );
  }

  const navContent = (
    <>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {title}
      </h2>
      <nav aria-label="Article sections" className="mt-3 max-h-[calc(100vh-18rem)] overflow-y-auto pr-1">
        <ul className="space-y-1 border-l border-border text-sm">
          {headings.map((heading) => {
            const isActive = activeId === heading.id;
            return (
              <li key={heading.id}>
                <a
                  href={`#${heading.id}`}
                  className={cn(
                    "-ml-px block border-l-2 py-1 pr-2 text-sm leading-snug transition-colors",
                    heading.level === 2 && "pl-3.5",
                    heading.level === 3 && "pl-6",
                    heading.level === 4 && "pl-8",
                    isActive
                      ? "border-accent font-medium text-accent"
                      : "border-transparent text-fg-muted hover:border-border-strong hover:text-fg",
                  )}
                >
                  {heading.text}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );

  if (embedded) {
    return <div className="no-print">{navContent}</div>;
  }

  return (
    <aside className="no-print hidden lg:block" aria-label="Table of contents">
      <div className="sticky top-24 rounded-xl border border-border bg-surface/60 p-5">
        {navContent}
      </div>
    </aside>
  );
}
