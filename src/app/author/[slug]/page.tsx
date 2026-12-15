import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, User } from "lucide-react";
import { getAllArticles, getAllAuthors, getAuthorBySlug } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { buildAuthorProfileJsonLd, buildBreadcrumbJsonLd } from "@/lib/seo/structured-data";
import { ArticleCard } from "@/components/articles/article-card";
import { absoluteUrl } from "@/lib/utils";

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const authorIds = new Set<string>(getAllAuthors().map((a) => a.id));
  for (const article of getAllArticles()) {
    authorIds.add(article.authorSlug);
  }
  return Array.from(authorIds).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { author, articles } = getAuthorBySlug(slug);
  if (!author) {
    return { title: "Author Not Found" };
  }

  return buildPageMetadata({
    title: author.name,
    description: `${author.role} — ${author.bio}`,
    path: `/author/${author.id}`,
    noindex: articles.length === 0,
  });
}

export default async function AuthorProfilePage({ params }: AuthorPageProps) {
  const { slug } = await params;
  const { author, articles } = getAuthorBySlug(slug);

  if (!author) {
    notFound();
  }

  const profileJsonLd = buildAuthorProfileJsonLd(author);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: absoluteUrl("/") },
    { name: author.name, url: absoluteUrl(`/author/${author.id}`) },
  ]);

  return (
    <div className="mx-auto max-w-screen-2xl px-4 pb-12 pt-5 sm:px-6 sm:pb-16 sm:pt-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All articles
      </Link>

      <header className="mt-4 border-b border-border pb-8">
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent">
          <User className="h-3.5 w-3.5" aria-hidden="true" />
          {author.role}
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {author.name}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-fg-muted">{author.bio}</p>

        <div className="mt-5 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-mono text-fg-subtle">
            {articles.length} published {articles.length === 1 ? "article" : "articles"}
          </span>
          {author.github && (
            <a
              href={author.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {author.twitter && (
            <a
              href={author.twitter}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              X / Twitter <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {author.website && (
            <a
              href={author.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              Website <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </header>

      {articles.length === 0 ? (
        <div className="mt-10 rounded-xl bg-surface p-10 text-center">
          <p className="text-sm font-medium text-fg">No published articles from this contributor yet.</p>
        </div>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {articles.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
