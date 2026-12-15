import Link from "next/link";
import { BookOpen, Calendar, Clock, Hash, RefreshCw, User } from "lucide-react";
import { ArticleActions } from "@/components/articles/article-actions";
import type { StoredArticleMeta } from "@/lib/storage/reader-state";
import { formatDate } from "@/lib/utils";
import type { Article } from "@/types/article";

interface ArticleHeaderProps {
  article: Article;
  storedArticleMeta: StoredArticleMeta;
  articleUrl: string;
}

/**
 * Renders the article category badges, action toolbar, title, description, metadata, and mobile tags.
 */
export function ArticleHeader({
  article,
  storedArticleMeta,
  articleUrl,
}: ArticleHeaderProps) {
  return (
    <header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/category/${article.categorySlug}`}
            className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:border-border-strong"
          >
            {article.category}
          </Link>
          {article.subcategory && article.subcategorySlug && (
            <Link
              href={`/category/${article.categorySlug}/${article.subcategorySlug}`}
              className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
            >
              {article.subcategory}
            </Link>
          )}
        </div>

        <ArticleActions article={storedArticleMeta} articleUrl={articleUrl} iconOnly />
      </div>

      <h1 className="mt-4 text-2xl font-bold tracking-tight text-fg sm:text-4xl lg:text-[2.1875rem] lg:leading-[1.14]">
        {article.title}
      </h1>

      <p data-article-summary className="mt-4 text-base leading-relaxed text-fg-muted sm:text-lg">
        {article.description}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-border py-3.5 text-xs text-fg-muted sm:text-sm">
        <Link
          href={`/author/${article.authorSlug}`}
          className="inline-flex items-center gap-1.5 font-medium text-fg transition-colors hover:text-accent"
        >
          <User className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
          {article.author}
        </Link>
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
          <time dateTime={article.date}>{formatDate(article.date, "long")}</time>
        </span>
        {article.updated && (
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
            <time dateTime={article.updated}>
              Updated {formatDate(article.updated, "short")}
            </time>
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
          {article.readingTime.text}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
          {article.readingTime.words.toLocaleString()} words
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5 xl:hidden">
        {article.tagSlugs.map((tag) => (
          <Link
            key={tag.slug}
            href={`/tag/${tag.slug}`}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-fg-muted"
          >
            <Hash className="h-3 w-3 text-accent" aria-hidden="true" />
            {tag.name}
          </Link>
        ))}
      </div>
    </header>
  );
}
