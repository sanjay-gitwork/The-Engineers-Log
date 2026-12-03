"use client";

import * as React from "react";
import { BookOpen, X } from "lucide-react";
import {
  clearReadingProgress,
  getReadingProgress,
  saveReadingProgress,
} from "@/lib/storage/reader-state";

export function ResumeReadingPrompt({ slug }: { slug: string }) {
  const [savedEntry, setSavedEntry] = React.useState<{
    scrollY: number;
    percent: number;
  } | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    const existing = getReadingProgress(slug);
    const currentScroll = window.scrollY;
    if (
      existing &&
      existing.scrollY > 240 &&
      existing.percent >= 8 &&
      existing.percent < 92 &&
      currentScroll < 160
    ) {
      setSavedEntry({ scrollY: existing.scrollY, percent: existing.percent });
    }

    let timer: number | undefined;
    const handleScroll = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
      timer = window.setTimeout(() => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight <= 0) return;

        const y = window.scrollY;
        const percent = (y / docHeight) * 100;

        if (percent >= 95) {
          clearReadingProgress(slug);
        } else if (y > 200) {
          saveReadingProgress(slug, y, percent);
        }
      }, 250);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [slug]);

  if (!savedEntry || dismissed) {
    return null;
  }

  const handleResume = () => {
    window.scrollTo({ top: savedEntry.scrollY, behavior: "smooth" });
    setDismissed(true);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-6 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-border-strong bg-surface-elevated/95 px-4 py-3 shadow-xl backdrop-blur-md"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="truncate text-xs font-medium text-fg">
          Resume where you left off{" "}
          <span className="font-mono text-fg-subtle">({savedEntry.percent}%)</span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={handleResume}
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg transition-opacity hover:opacity-90"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss continue reading prompt"
          className="rounded-lg p-1.5 text-fg-subtle transition-colors hover:bg-surface hover:text-fg"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
