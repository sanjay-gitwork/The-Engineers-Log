"use client";

import * as React from "react";
import { Bookmark, Check, Download, ExternalLink, FileDown, Link2, Share2 } from "lucide-react";
import {
  isArticleBookmarked,
  recordArticleView,
  subscribeReaderStorage,
  toggleArticleBookmark,
  type StoredArticleMeta,
} from "@/lib/storage/reader-state";
import { cn } from "@/lib/utils";

interface ArticleActionsProps {
  article: StoredArticleMeta;
  articleUrl: string;
  iconOnly?: boolean;
}

export function ArticleViewTracker({ article }: { article: StoredArticleMeta }) {
  const {
    slug,
    title,
    description,
    category,
    categorySlug,
    date,
    readingTimeText,
    author,
  } = article;

  React.useEffect(() => {
    recordArticleView({
      slug,
      title,
      description,
      category,
      categorySlug,
      date,
      readingTimeText,
      author,
    });
  }, [slug, title, description, category, categorySlug, date, readingTimeText, author]);

  return null;
}

export function ArticleActions({
  article,
  articleUrl,
  iconOnly = false,
}: ArticleActionsProps) {
  const [bookmarked, setBookmarked] = React.useState(false);
  const [copyStatus, setCopyStatus] = React.useState<"idle" | "copied" | "failed">("idle");
  const [shareOpen, setShareOpen] = React.useState(false);
  const shareRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setBookmarked(isArticleBookmarked(article.slug));

    return subscribeReaderStorage(() => {
      setBookmarked(isArticleBookmarked(article.slug));
    });
  }, [article.slug]);

  React.useEffect(() => {
    if (!shareOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShareOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, [shareOpen]);

  const handleToggleBookmark = () => {
    const next = toggleArticleBookmark(article);
    setBookmarked(next);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(articleUrl);
      setCopyStatus("copied");
      window.setTimeout(() => setCopyStatus("idle"), 2000);
    } catch {
      setCopyStatus("failed");
      window.setTimeout(() => setCopyStatus("idle"), 2000);
    }
  };

  const encodedUrl = encodeURIComponent(articleUrl);
  const encodedTitle = encodeURIComponent(article.title);

  if (iconOnly) {
    const iconButtonClass =
      "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted transition-colors hover:border-border-strong hover:text-fg";

    return (
      <div className="no-print flex items-center gap-1.5" role="toolbar" aria-label="Article actions">
        <button
          type="button"
          onClick={handleToggleBookmark}
          aria-pressed={bookmarked}
          aria-label={bookmarked ? "Remove bookmark" : "Bookmark article"}
          title={bookmarked ? "Saved to bookmarks" : "Bookmark article"}
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
            bookmarked
              ? "border-accent bg-accent-muted text-accent"
              : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
          )}
        >
          <Bookmark
            className={cn("h-3.5 w-3.5", bookmarked && "fill-current")}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          aria-label={
            copyStatus === "copied"
              ? "Article link copied"
              : copyStatus === "failed"
                ? "Failed to copy article link"
                : "Copy article link"
          }
          title={
            copyStatus === "copied"
              ? "Copied link"
              : copyStatus === "failed"
                ? "Copy failed"
                : "Copy link"
          }
          className={iconButtonClass}
        >
          {copyStatus === "copied" ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          ) : copyStatus === "failed" ? (
            <Link2 className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
          ) : (
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <div ref={shareRef} className="relative">
          <button
            type="button"
            onClick={() => setShareOpen((prev) => !prev)}
            aria-expanded={shareOpen}
            aria-haspopup="menu"
            aria-label="Share article"
            title="Share article"
            className={iconButtonClass}
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {shareOpen && (
            <div
              role="menu"
              aria-label="Share options"
              className="absolute right-0 top-full z-30 mt-1.5 w-40 rounded-xl border border-border bg-surface-elevated p-1.5 shadow-xl"
            >
              <a
                role="menuitem"
                href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShareOpen(false)}
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <span>Share on X</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                role="menuitem"
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShareOpen(false)}
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <span>LinkedIn</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          aria-label="Export article as PDF"
          title="Export PDF"
          className={iconButtonClass}
        >
          <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <a
          href={`/articles/${article.slug}/raw`}
          download={`${article.slug}.md`}
          aria-label="Download raw Markdown file"
          title="Download .md"
          className={iconButtonClass}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleToggleBookmark}
        aria-pressed={bookmarked}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
          bookmarked
            ? "border-accent bg-accent-muted text-accent"
            : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
        )}
      >
        <Bookmark
          className={cn("h-3.5 w-3.5", bookmarked && "fill-current")}
          aria-hidden="true"
        />
        {bookmarked ? "Saved" : "Bookmark"}
      </button>

      <button
        type="button"
        onClick={handleCopyLink}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      >
        {copyStatus === "copied" ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            Copied link
          </>
        ) : copyStatus === "failed" ? (
          <>
            <Link2 className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
            Copy failed
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            Copy link
          </>
        )}
      </button>

      <a
        href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        Share on X
      </a>

      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      >
        LinkedIn
      </a>

      <button
        type="button"
        onClick={() => window.print()}
        title="Export formatted article as PDF"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      >
        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
        Export PDF
      </button>

      <a
        href={`/articles/${article.slug}/raw`}
        download={`${article.slug}.md`}
        title="Download raw Markdown source (.md)"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Download .md
      </a>
    </div>
  );
}
