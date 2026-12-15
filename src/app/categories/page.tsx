import type { Metadata } from "next";
import { CategoryCard } from "@/components/categories/category-card";
import { getAllArticles, getAllCategories } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";

export function generateMetadata(): Metadata {
  const articles = getAllArticles();
  return buildPageMetadata({
    title: "Categories",
    description:
      "Browse all active engineering categories, topic descriptions, and category-specific RSS feeds.",
    path: "/categories",
    noindex: articles.length === 0,
  });
}

export default function CategoriesIndexPage() {
  const categories = getAllCategories();
  const articles = getAllArticles();
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: "Categories",
    description:
      "Browse all active engineering categories, subcategories, and category-specific RSS feeds.",
    url: absoluteUrl("/categories"),
    items: categories
      .filter((cat) => cat.count > 0)
      .map((cat) => ({
        name: cat.name,
        url: absoluteUrl(`/category/${cat.slug}`),
      })),
  });

  return (
    <div className="mx-auto max-w-screen-2xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <header className="mb-10 border-b border-border pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-accent">Directory</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          Categories
        </h1>
        <p className="mt-3 max-w-2xl text-base text-fg-muted">
          {categories.length} active engineering topics spanning {articles.length} published
          articles.
        </p>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <CategoryCard key={category.slug} category={category} />
        ))}
      </div>
    </div>
  );
}
