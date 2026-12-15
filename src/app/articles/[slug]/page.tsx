import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  getAdjacentArticles,
  getAllArticles,
  getArticleBySlug,
  getArticlesInSeries,
  getRelatedArticles,
} from "@/lib/markdown/content";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
} from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";
import { ArticleViewTracker } from "@/components/articles/article-actions";
import { ArticleAuthorCard } from "@/components/articles/article-author-card";
import { ArticleBody } from "@/components/articles/article-body";
import { ArticleFaq } from "@/components/articles/article-faq";
import { ArticleHeader } from "@/components/articles/article-header";
import { ArticlePagination } from "@/components/articles/article-pagination";
import { ArticleRightRail } from "@/components/articles/article-right-rail";
import { ReadingProgress } from "@/components/articles/reading-progress";
import { RelatedReadingSection } from "@/components/articles/related-reading";
import { ResumeReadingPrompt } from "@/components/articles/resume-reading-prompt";
import { SeriesNav } from "@/components/articles/series-nav";
import { TableOfContents } from "@/components/articles/table-of-contents";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const articles = getAllArticles();
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) {
    return { title: "Article Not Found" };
  }

  const canonical = article.canonicalUrl ?? `/articles/${article.slug}`;
  const canonicalUrl = article.canonicalUrl ?? absoluteUrl(`/articles/${article.slug}`);
  const ogImageUrl = `/articles/${article.slug}/opengraph-image`;

  return {
    title: article.title,
    description: article.description,
    authors: [{ name: article.author }],
    keywords: article.tags,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "article",
      title: article.title,
      description: article.description,
      url: canonicalUrl,
      publishedTime: article.date,
      modifiedTime: article.updated ?? article.date,
      authors: [article.author],
      section: article.category,
      tags: article.tags,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
      images: [ogImageUrl],
    },
  };
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const { prev, next } = getAdjacentArticles(article.slug);
  const related = getRelatedArticles(article, 3);
  const seriesArticles = article.series ? getArticlesInSeries(article.series.name) : [];
  const articleUrl = absoluteUrl(`/articles/${article.slug}`);

  const articleJsonLd = buildArticleJsonLd(article);
  const breadcrumbItems = [
    { name: "Home", url: absoluteUrl("/") },
    { name: article.category, url: absoluteUrl(`/category/${article.categorySlug}`) },
    ...(article.subcategory && article.subcategorySlug
      ? [
          {
            name: article.subcategory,
            url: absoluteUrl(`/category/${article.categorySlug}/${article.subcategorySlug}`),
          },
        ]
      : []),
    { name: article.title, url: articleUrl },
  ];
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbItems);
  const faqJsonLd = article.faq && article.faq.length > 0 ? buildFaqJsonLd(article.faq) : null;

  const storedArticleMeta = {
    slug: article.slug,
    title: article.title,
    description: article.description,
    category: article.category,
    categorySlug: article.categorySlug,
    date: article.date,
    readingTimeText: article.readingTime.text,
    author: article.author,
  };

  return (
    <>
      <ReadingProgress />
      <ArticleViewTracker article={storedArticleMeta} />
      <ResumeReadingPrompt slug={article.slug} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}

      <article className="mx-auto max-w-screen-2xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid gap-6 md:grid-cols-12 md:items-start xl:gap-8">
          <aside
            aria-label="Article navigation and topics"
            className="no-print hidden space-y-7 md:sticky md:top-24 md:col-span-4 md:block md:max-h-[calc(100vh-7rem)] md:overflow-y-auto md:pr-1 xl:col-span-3 xl:max-h-none xl:overflow-visible xl:pr-0"
          >
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to all articles
              </Link>
            </div>

            {article.headings.length > 0 && (
              <div className="border-t border-border pt-6">
                <TableOfContents headings={article.headings} title="Contents" embedded />
              </div>
            )}

            {related.length > 0 && (
              <div className="xl:hidden">
                <RelatedReadingSection categorySlug={article.categorySlug} related={related} />
              </div>
            )}
          </aside>

          <div className="w-full min-w-0 md:col-span-8 xl:col-span-6">
            <nav
              aria-label="Breadcrumb"
              className="no-print mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle"
            >
              <Link href="/" className="transition-colors hover:text-fg">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <Link
                href={`/category/${article.categorySlug}`}
                className="transition-colors hover:text-fg"
              >
                {article.category}
              </Link>
              {article.subcategory && article.subcategorySlug && (
                <>
                  <span aria-hidden="true">/</span>
                  <Link
                    href={`/category/${article.categorySlug}/${article.subcategorySlug}`}
                    className="transition-colors hover:text-fg"
                  >
                    {article.subcategory}
                  </Link>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span className="max-w-full truncate text-fg-muted">{article.title}</span>
            </nav>

            <ArticleHeader
              article={article}
              storedArticleMeta={storedArticleMeta}
              articleUrl={articleUrl}
            />

            <div className="mt-7">
              <TableOfContents headings={article.headings} variant="mobile" />
            </div>

            {article.series && seriesArticles.length > 0 && (
              <SeriesNav
                seriesName={article.series.name}
                currentSlug={article.slug}
                currentPart={article.series.part}
                articles={seriesArticles}
              />
            )}

            <div className="mt-8">
              <ArticleBody html={article.html} />
            </div>

            {article.faq && article.faq.length > 0 && <ArticleFaq items={article.faq} />}

            <ArticleAuthorCard
              author={article.author}
              authorSlug={article.authorSlug}
              authorProfile={article.authorProfile}
            />

            <ArticlePagination prev={prev} next={next} />
          </div>

          <ArticleRightRail
            categorySlug={article.categorySlug}
            tagSlugs={article.tagSlugs}
            related={related}
          />
        </div>
      </article>
    </>
  );
}
