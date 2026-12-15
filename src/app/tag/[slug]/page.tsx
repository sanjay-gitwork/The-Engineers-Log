import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Hash } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getAllTags, getArticlesByTag } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { ArticleCard } from "@/components/articles/article-card";
import { absoluteUrl } from "@/lib/utils";

interface TagPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllTags().map((tag) => ({ slug: tag.slug }));
}

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { tag } = getArticlesByTag(slug);
  if (!tag) {
    return { title: "Tag Not Found" };
  }

  return buildPageMetadata({
    title: `#${tag.name}`,
    description: `Articles tagged with ${tag.name} on ${siteConfig.name}.`,
    path: `/tag/${tag.slug}`,
    noindex: tag.count < 2,
  });
}

export default async function TagPage({ params }: TagPageProps) {
  const { slug } = await params;
  const { tag, articles } = getArticlesByTag(slug);

  if (!tag) {
    notFound();
  }

  const tagUrl = absoluteUrl(`/tag/${tag.slug}`);
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: `#${tag.name}`,
    description: `Articles tagged with ${tag.name} on ${siteConfig.name}.`,
    url: tagUrl,
    items: articles.map((a) => ({ name: a.title, url: absoluteUrl(`/articles/${a.slug}`) })),
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: absoluteUrl("/") },
    { name: `#${tag.name}`, url: tagUrl },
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
        <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent">
          <Hash className="h-3.5 w-3.5" aria-hidden="true" />
          Tag Archive
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          #{tag.name}
        </h1>
        <p className="mt-3 font-mono text-xs text-fg-subtle">
          {articles.length} related {articles.length === 1 ? "article" : "articles"}
        </p>
      </header>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {articles.map((article) => (
          <ArticleCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
