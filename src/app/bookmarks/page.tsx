import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookmarkCheck } from "lucide-react";
import { BookmarksClient } from "@/components/articles/bookmarks-client";
import { getAllArticles } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Bookmarks",
  description: "Your locally saved articles and recent reading history.",
  path: "/bookmarks",
  noindex: true,
});

export default function BookmarksPage() {
  const publishedArticles = getAllArticles().map((article) => ({
    slug: article.slug,
    title: article.title,
    description: article.description,
    category: article.category,
    categorySlug: article.categorySlug,
    date: article.date,
    readingTimeText: article.readingTime.text,
    author: article.author,
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:px-8">
      <header className="mb-10 flex flex-col justify-between gap-4 border-b border-border pb-8 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-fg-muted">
            <BookmarkCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Reading Queue
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
            Bookmarks
          </h1>
          <p className="mt-2 max-w-2xl text-base text-fg-muted">
            Articles you’ve bookmarked and guides you’ve opened recently—stored privately in your
            browser’s local storage with instant resume.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-medium text-fg transition-colors hover:border-border-strong"
          >
            Browse all articles
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <BookmarksClient publishedArticles={publishedArticles} />
    </div>
  );
}
