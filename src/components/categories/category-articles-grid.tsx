import Link from "next/link";
import { ArticleCard } from "@/components/articles/article-card";
import type { ArticleSummary } from "@/types/article";

interface CategoryArticlesGridProps {
  articles: ArticleSummary[];
  topicName: string;
  parentCategory?: { name: string; slug: string };
}

/**
 * Renders the article card grid for category and subcategory pages, or a clean empty state.
 */
export function CategoryArticlesGrid({
  articles,
  topicName,
  parentCategory,
}: CategoryArticlesGridProps) {
  if (articles.length > 0) {
    return (
      <div className="mt-10 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {articles.map((article) => (
          <ArticleCard key={article.slug} article={article} />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-10 rounded-xl border border-border bg-surface p-8 text-center">
      <p className="text-sm font-medium text-fg">
        No articles published in {topicName} yet.
      </p>
      <p className="mt-1 text-xs text-fg-muted">
        {parentCategory ? (
          <>
            Explore{" "}
            <Link
              href={`/category/${parentCategory.slug}`}
              className="font-medium text-accent hover:underline"
            >
              all {parentCategory.name} topics
            </Link>{" "}
            or{" "}
          </>
        ) : (
          "Select a topic above or "
        )}
        <Link href="/categories" className="font-medium text-accent hover:underline">
          browse all categories
        </Link>
        .
      </p>
    </div>
  );
}
