import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Hash,
  RefreshCw,
  Rss,
  User,
} from "lucide-react";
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
import { absoluteUrl, formatDate } from "@/lib/utils";
import { ArticleCover } from "@/components/ui/article-cover";
import { ArticleBody } from "@/components/articles/article-body";
import { ArticleFaq } from "@/components/articles/article-faq";
import { SeriesNav } from "@/components/articles/series-nav";
import { TableOfContents } from "@/components/articles/table-of-contents";
import { ReadingProgress } from "@/components/articles/reading-progress";
import { ResumeReadingPrompt } from "@/components/articles/resume-reading-prompt";
import { ArticleActions, ArticleViewTracker } from "@/components/articles/article-actions";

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
      url: absoluteUrl(`/articles/${article.slug}`),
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

function RelatedReadingSection({
  categorySlug,
  related,
}: {
  categorySlug: string;
  related: ReturnType<typeof getRelatedArticles>;
}) {
  if (related.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl bg-surface/60 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
          Related Reading
        </h2>
        <Link
          href={`/category/${categorySlug}`}
          className="text-xs font-medium text-accent hover:underline"
        >
          More →
        </Link>
      </div>

      <ul className="mt-4 space-y-4">
        {related.map((item) => (
          <li
            key={item.slug}
            className="border-t border-border pt-3.5 first:border-t-0 first:pt-0"
          >
            <Link href={`/articles/${item.slug}`} className="group block">
              <span className="font-mono text-xs font-medium text-accent">{item.category}</span>
              <h3 className="mt-1 line-clamp-2 text-base font-semibold leading-snug text-fg transition-colors group-hover:text-accent">
                {item.title}
              </h3>
              <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-muted">
                {item.description}
              </p>
              <p className="mt-1.5 text-xs text-fg-subtle">
                {formatDate(item.date, "short")} · {item.readingTime.text}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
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
    cover: article.cover,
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
          {/* Column 1 (Left Sticky Rail): Navigation, Section Outline & Tablet Related Reading */}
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
                <TableOfContents
                  headings={article.headings}
                  title="Contents"
                  embedded
                />
              </div>
            )}

            {related.length > 0 && (
              <div className="xl:hidden">
                <RelatedReadingSection
                  categorySlug={article.categorySlug}
                  related={related}
                />
              </div>
            )}
          </aside>

          {/* Column 2 (Middle Column): Complete Article Experience */}
          <div className="w-full min-w-0 md:col-span-8 xl:col-span-6">
            {/* Breadcrumb */}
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

            {/* Article Header */}
            <header>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/category/${article.categorySlug}`}
                    className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:border-border-strong"
                  >
                    {article.category}
                  </Link>
                  {article.subcategory && article.subcategorySlug && (
                    <Link
                      href={`/category/${article.categorySlug}/${article.subcategorySlug}`}
                      className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                    >
                      {article.subcategory}
                    </Link>
                  )}
                </div>

                <ArticleActions
                  article={storedArticleMeta}
                  articleUrl={articleUrl}
                  iconOnly
                />
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight text-fg sm:text-4xl lg:text-[2.1875rem] lg:leading-[1.14]">
                {article.title}
              </h1>

              <p className="mt-4 text-base leading-relaxed text-fg-muted sm:text-lg">
                {article.description}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-border py-3.5 text-xs text-fg-muted sm:text-sm">
                <Link
                  href={`/author/${article.authorSlug}`}
                  className="inline-flex items-center gap-1.5 font-medium text-fg transition-colors hover:text-accent"
                >
                  <User className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  {article.author}
                </Link>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  <time dateTime={article.date}>{formatDate(article.date, "long")}</time>
                </span>
                {article.updated && (
                  <span className="inline-flex items-center gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
                    <time dateTime={article.updated}>
                      Updated {formatDate(article.updated, "short")}
                    </time>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  {article.readingTime.text}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  {article.readingTime.words.toLocaleString()} words
                </span>
              </div>

              {/* Mobile & tablet inline tags (hidden on desktop xl+ where right rail renders them) */}
              <div className="mt-4 flex flex-wrap gap-1.5 xl:hidden">
                {article.tagSlugs.map((tag) => (
                  <Link
                    key={tag.slug}
                    href={`/tag/${tag.slug}`}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-fg-muted"
                  >
                    <Hash className="h-3 w-3 text-accent" aria-hidden="true" />
                    {tag.name}
                  </Link>
                ))}
              </div>
            </header>

            {/* Cover Image */}
            <div className="mt-7">
              <ArticleCover
                src={article.cover}
                alt={article.coverAlt}
                category={article.category}
                title={article.title}
                priority
                sizes="(max-width: 1024px) 100vw, 760px"
                aspectClassName="aspect-[16/9]"
              />
            </div>

            {/* Mobile Collapsible Contents */}
            <div className="mt-7">
              <TableOfContents headings={article.headings} variant="mobile" />
            </div>

            {/* Multi-Part Series Navigation */}
            {article.series && seriesArticles.length > 0 && (
              <SeriesNav
                seriesName={article.series.name}
                currentSlug={article.slug}
                currentPart={article.series.part}
                articles={seriesArticles}
              />
            )}

            {/* Main Markdown Content */}
            <div className="mt-8">
              <ArticleBody html={article.html} />
            </div>

            {article.faq && article.faq.length > 0 && <ArticleFaq items={article.faq} />}

            {/* Author Card */}
            <section
              aria-label="About the author"
              className="mt-14 rounded-xl bg-surface p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                    Written by
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-fg">
                    <Link
                      href={`/author/${article.authorSlug}`}
                      className="transition-colors hover:text-accent"
                    >
                      {article.author}
                    </Link>
                  </h2>
                  {article.authorProfile?.role && (
                    <p className="text-xs font-medium text-accent">
                      {article.authorProfile.role}
                    </p>
                  )}
                </div>
                {article.authorProfile?.github && (
                  <a
                    href={article.authorProfile.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-print text-xs font-medium text-fg-muted hover:text-fg"
                  >
                    GitHub →
                  </a>
                )}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-fg-muted">
                {article.authorProfile?.bio ??
                  `Engineering contributor at ${siteConfig.name} publishing technical deep dives on software development, AI systems, and developer tooling.`}
              </p>
            </section>

            {/* Previous & Next Article Navigation */}
            {(prev || next) && (
              <nav
                aria-label="Article pagination"
                className="no-print mt-10 grid gap-4 border-t border-border pt-8 sm:grid-cols-2"
              >
                {prev ? (
                  <Link
                    href={`/articles/${prev.slug}`}
                    className="group rounded-xl bg-surface p-4 transition-colors hover:bg-surface-hover"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-subtle">
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Previous Article
                    </span>
                    <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-fg group-hover:text-accent">
                      {prev.title}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg-muted">
                      {prev.description}
                    </p>
                  </Link>
                ) : (
                  <div />
                )}

                {next && (
                  <Link
                    href={`/articles/${next.slug}`}
                    className="group rounded-xl bg-surface p-4 transition-colors hover:bg-surface-hover sm:text-right"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-subtle sm:justify-end">
                      Next Article
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-fg group-hover:text-accent">
                      {next.title}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg-muted">
                      {next.description}
                    </p>
                  </Link>
                )}
              </nav>
            )}
          </div>

          {/* Column 3 (Right Sticky Rail): Hidden on tablet md/lg for 4/8 layout; shown on desktop xl+ */}
          <aside
            aria-label="Article tags and related reading"
            className="no-print min-w-0 space-y-6 md:hidden xl:sticky xl:top-24 xl:col-span-3 xl:block"
          >
            {/* Tags */}
            <div className="hidden rounded-xl bg-surface/60 p-5 xl:block">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                Tags
              </h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {article.tagSlugs.map((tag) => (
                  <Link
                    key={tag.slug}
                    href={`/tag/${tag.slug}`}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-xs text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                  >
                    <Hash className="h-3 w-3 text-accent" aria-hidden="true" />
                    {tag.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* Related Reading */}
            <RelatedReadingSection
              categorySlug={article.categorySlug}
              related={related}
            />

            {/* Syndication Card */}
            <div className="rounded-xl bg-surface/40 p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-fg">
                <Rss className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Subscribe via RSS
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
                Follow new engineering essays directly in your feed reader without noise.
              </p>
              <a
                href="/rss.xml"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Open RSS Feed <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}
