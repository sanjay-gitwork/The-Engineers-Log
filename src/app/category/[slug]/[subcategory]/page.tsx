import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban } from "lucide-react";
import { CategoryArticlesGrid } from "@/components/categories/category-articles-grid";
import { SubcategoryFilterBar } from "@/components/categories/subcategory-filter-bar";
import { siteConfig } from "@/config/site";
import { getAllCategories, getArticlesBySubcategory } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";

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
  const { category, subcategory, articles } = getArticlesBySubcategory(slug, subSlug);

  if (!category || !subcategory) {
    return { title: "Subcategory Not Found" };
  }

  return buildPageMetadata({
    title: `${category.name} / ${subcategory.name}`,
    description: `${subcategory.name} articles under ${category.name} on ${siteConfig.name}.`,
    path: `/category/${category.slug}/${subcategory.slug}`,
    noindex: articles.length === 0,
  });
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
    <div className="mx-auto max-w-screen-2xl px-4 pb-12 pt-5 sm:px-6 sm:pb-16 sm:pt-6 lg:px-8">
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

      <header className="mt-4 border-b border-border pb-8">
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
          <SubcategoryFilterBar
            category={category}
            activeSubcategorySlug={subcategory.slug}
          />
        )}
      </header>

      <CategoryArticlesGrid
        articles={articles}
        topicName={subcategory.name}
        parentCategory={{ name: category.name, slug: category.slug }}
      />
    </div>
  );
}
