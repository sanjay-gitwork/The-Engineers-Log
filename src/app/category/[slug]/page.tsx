import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, Rss } from "lucide-react";
import { CategoryArticlesGrid } from "@/components/categories/category-articles-grid";
import { SubcategoryFilterBar } from "@/components/categories/subcategory-filter-bar";
import { getAllCategories, getArticlesByCategory } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllCategories().map((cat) => ({ slug: cat.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { category, articles } = getArticlesByCategory(slug);
  if (!category) {
    return { title: "Category Not Found" };
  }

  return buildPageMetadata({
    title: category.name,
    description: category.description,
    path: `/category/${category.slug}`,
    noindex: articles.length === 0,
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const { category, articles } = getArticlesByCategory(slug);

  if (!category) {
    notFound();
  }

  const categoryUrl = absoluteUrl(`/category/${category.slug}`);
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: category.name,
    description: category.description,
    url: categoryUrl,
    items: articles.map((a) => ({ name: a.title, url: absoluteUrl(`/articles/${a.slug}`) })),
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: absoluteUrl("/") },
    { name: "Categories", url: absoluteUrl("/categories") },
    { name: category.name, url: categoryUrl },
  ]);

  return (
    <div className="mx-auto max-w-screen-2xl px-4 pb-12 pt-5 sm:px-6 sm:pb-16 sm:pt-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All articles
      </Link>

      <header className="mt-4 border-b border-border pb-8">
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent">
          <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
          Category Archive
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {category.name}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-fg-muted">{category.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="font-mono text-xs text-fg-subtle">
            {articles.length} published {articles.length === 1 ? "article" : "articles"}
          </p>
          {articles.length > 0 && (
            <a
              href={`/category/${category.slug}/rss.xml`}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
            >
              <Rss className="h-3 w-3 text-accent" aria-hidden="true" />
              Category RSS
            </a>
          )}
        </div>

        {category.subcategories.length > 0 && <SubcategoryFilterBar category={category} />}
      </header>

      <CategoryArticlesGrid articles={articles} topicName={category.name} />
    </div>
  );
}
