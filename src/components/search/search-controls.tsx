"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { splitHighlightParts } from "@/lib/search/search-engine";
import { cn } from "@/lib/utils";

export const QUICK_TOPICS = [
  "TypeScript",
  "Next.js",
  "Docker",
  "AI",
  "API",
  "Git",
  "Scaling",
] as const;

export function Highlight({ text, query }: { text: string; query: string }) {
  const parts = splitHighlightParts(text, query);
  return (
    <>
      {parts.map((part, idx) =>
        part.highlighted ? (
          <mark
            key={`${idx}-${part.text}`}
            className="rounded bg-accent-muted px-0.5 font-medium text-accent"
          >
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={`${idx}-${part.text}`}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

interface SearchInputWithTopicsProps {
  query: string;
  onQueryChange: (nextQuery: string) => void;
  onSearchFocus?: () => void;
  quickTopics?: readonly string[];
  placeholder?: string;
  ariaLabel?: string;
  rightSlot?: React.ReactNode;
}

export function SearchInputWithTopics({
  query,
  onQueryChange,
  onSearchFocus,
  quickTopics = QUICK_TOPICS,
  placeholder = "Search titles, descriptions, full article content, categories, or tags...",
  ariaLabel = "Search publication articles",
  rightSlot,
}: SearchInputWithTopicsProps) {
  return (
    <div>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={onSearchFocus}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="h-12 w-full rounded-xl border border-border bg-surface-elevated pl-11 pr-11 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-fg-subtle hover:bg-surface hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3.5 flex flex-col gap-2.5 text-xs sm:mt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {quickTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-fg-subtle">Quick topics:</span>
            {quickTopics.map((term) => {
              const isActive = query.trim().toLowerCase() === term.toLowerCase();
              return (
                <button
                  key={term}
                  type="button"
                  onClick={() => onQueryChange(term)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 transition-colors",
                    isActive
                      ? "border-accent bg-accent-muted font-medium text-accent"
                      : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                  )}
                >
                  {term}
                </button>
              );
            })}
          </div>
        )}

        {rightSlot && <div className="w-full shrink-0 sm:w-auto">{rightSlot}</div>}
      </div>
    </div>
  );
}
