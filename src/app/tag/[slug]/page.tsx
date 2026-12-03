import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Hash } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getAllTags, getArticlesByTag } from "@/lib/markdown/content";
import { ArticleCard } from "@/components/articles/article-card";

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

  return {
    title: `#${tag.name}`,
    description: `Articles tagged with ${tag.name} on ${siteConfig.name}.`,
    alternates: {
      canonical: `/tag/${tag.slug}`,
    },
    robots:
      tag.count < 2
        ? { index: false, follow: true }
        : { index: true, follow: true },
  };
}

export default async function TagPage({ params }: TagPageProps) {
  const { slug } = await params;
  const { tag, articles } = getArticlesByTag(slug);

  if (!tag) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All articles
      </Link>

      <header className="mt-6 border-b border-border pb-8">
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
