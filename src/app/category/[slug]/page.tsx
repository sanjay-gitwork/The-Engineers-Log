import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, Rss } from "lucide-react";
import { getAllCategories, getArticlesByCategory } from "@/lib/markdown/content";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";
import { ArticleCard } from "@/components/articles/article-card";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllCategories().map((cat) => ({ slug: cat.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { category } = getArticlesByCategory(slug);
  if (!category) {
    return { title: "Category Not Found" };
  }

  return {
    title: category.name,
    description: category.description,
    alternates: {
      canonical: `/category/${category.slug}`,
    },
  };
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
    <div className="mx-auto max-w-screen-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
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

      <header className="mt-6 border-b border-border pb-8">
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
          <a
            href={`/category/${category.slug}/rss.xml`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
          >
            <Rss className="h-3 w-3 text-accent" aria-hidden="true" />
            Category RSS
          </a>
        </div>

        {category.subcategories.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-accent bg-accent px-3 py-1 text-xs font-medium text-accent-fg">
              All ({articles.length})
            </span>
            {category.subcategories.map((sub) => (
              <Link
                key={sub.slug}
                href={`/category/${category.slug}/${sub.slug}`}
                className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
              >
                {sub.name} ({sub.count})
              </Link>
            ))}
          </div>
        )}
      </header>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {articles.map((article) => (
          <ArticleCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
