import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getAllCategories, getArticlesBySubcategory } from "@/lib/markdown/content";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { ArticleCard } from "@/components/articles/article-card";
import { absoluteUrl, cn } from "@/lib/utils";

interface SubcategoryPageProps {
  params: Promise<{ slug: string; subcategory: string }>;
}

export async function generateStaticParams() {
  const categories = getAllCategories();
  const params: Array<{ slug: string; subcategory: string }> = [];

  for (const category of categories) {
    for (const sub of category.subcategories) {
      params.push({ slug: category.slug, subcategory: sub.slug });
    }
  }

  return params;
}

export async function generateMetadata({
  params,
}: SubcategoryPageProps): Promise<Metadata> {
  const { slug, subcategory: subSlug } = await params;
  const { category, subcategory } = getArticlesBySubcategory(slug, subSlug);

  if (!category || !subcategory) {
    return { title: "Subcategory Not Found" };
  }

  return {
    title: `${category.name} / ${subcategory.name}`,
    description: `${subcategory.name} articles under ${category.name} on ${siteConfig.name}.`,
    alternates: {
      canonical: `/category/${category.slug}/${subcategory.slug}`,
    },
  };
}

export default async function SubcategoryPage({ params }: SubcategoryPageProps) {
  const { slug, subcategory: subSlug } = await params;
  const { category, subcategory, articles } = getArticlesBySubcategory(slug, subSlug);

  if (!category || !subcategory) {
    notFound();
  }

  const subUrl = absoluteUrl(`/category/${category.slug}/${subcategory.slug}`);
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: `${category.name} / ${subcategory.name}`,
    description: `${subcategory.name} articles under ${category.name}.`,
    url: subUrl,
    items: articles.map((a) => ({ name: a.title, url: absoluteUrl(`/articles/${a.slug}`) })),
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: absoluteUrl("/") },
    { name: "Categories", url: absoluteUrl("/categories") },
    { name: category.name, url: absoluteUrl(`/category/${category.slug}`) },
    { name: subcategory.name, url: subUrl },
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
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-fg-muted">
        <Link
          href={`/category/${category.slug}`}
          className="inline-flex items-center gap-1.5 font-medium hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {category.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-fg">{subcategory.name}</span>
      </nav>

      <header className="mt-6 border-b border-border pb-8">
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent">
          <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
          {category.name} · Subcategory
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {subcategory.name}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-fg-muted">{category.description}</p>
        <p className="mt-3 font-mono text-xs text-fg-subtle">
          {articles.length} published {articles.length === 1 ? "article" : "articles"}
        </p>

        {category.subcategories.length > 1 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link
              href={`/category/${category.slug}`}
              className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
            >
              All {category.name}
            </Link>
            {category.subcategories.map((sub) => {
              const active = sub.slug === subcategory.slug;
              return (
                <Link
                  key={sub.slug}
                  href={`/category/${category.slug}/${sub.slug}`}
                  className={cn(
                    "rounded-lg border px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-accent bg-accent text-accent-fg"
                      : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                  )}
                >
                  {sub.name} ({sub.count})
                </Link>
              );
            })}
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
