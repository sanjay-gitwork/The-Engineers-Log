"use client";

import * as React from "react";
import { ArrowUp } from "lucide-react";

export function ReadingProgress() {
  const [progress, setProgress] = React.useState(0);
  const [showTop, setShowTop] = React.useState(false);

  React.useEffect(() => {
    const updateProgress = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(0);
        setShowTop(false);
        return;
      }
      const scrollTop = window.scrollY;
      const ratio = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
      setProgress(ratio);
      setShowTop(scrollTop > 480);
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="no-print fixed left-0 top-0 z-50 h-0.5 w-full bg-transparent"
      >
        <div
          className="h-full bg-accent transition-[width] duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>

      {showTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
          className="no-print fixed bottom-20 right-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-elevated text-fg-muted shadow-lg transition-colors hover:border-border-strong hover:text-fg sm:bottom-6 sm:right-6"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </>
  );
}
