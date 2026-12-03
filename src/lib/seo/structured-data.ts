import { siteConfig } from "@/config/site";
import { absoluteUrl } from "@/lib/utils";
import type { Article, ArticleFaqItem, AuthorProfile } from "@/types/article";

export function buildWebsiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteConfig.url}/#organization`,
        name: siteConfig.name,
        url: siteConfig.url,
        description: siteConfig.description,
      },
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        url: siteConfig.url,
        name: siteConfig.name,
        description: siteConfig.tagline,
        inLanguage: siteConfig.locale,
        publisher: {
          "@id": `${siteConfig.url}/#organization`,
        },
      },
    ],
  };
}

export function buildArticleJsonLd(article: Article) {
  const articleUrl = absoluteUrl(`/articles/${article.slug}`);
  const ogImageUrl = absoluteUrl(`/articles/${article.slug}/opengraph-image`);
  const coverUrl = article.cover ? absoluteUrl(article.cover) : undefined;
  const authorUrl = absoluteUrl(`/author/${article.authorSlug}`);

  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: article.title,
    description: article.description,
    inLanguage: siteConfig.locale,
    datePublished: article.date,
    dateModified: article.updated ?? article.date,
    author: {
      "@type": "Person",
      "@id": `${authorUrl}#person`,
      name: article.author,
      url: authorUrl,
    },
    publisher: {
      "@type": "Organization",
      "@id": `${siteConfig.url}/#organization`,
      name: siteConfig.name,
      url: siteConfig.url,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    url: articleUrl,
    articleSection: article.subcategory
      ? `${article.category} / ${article.subcategory}`
      : article.category,
    keywords: article.tags.join(", "),
    wordCount: article.readingTime.words,
    image: coverUrl ? [coverUrl, ogImageUrl] : [ogImageUrl],
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", ".editorial-prose p:first-of-type"],
    },
    ...(article.series
      ? {
          isPartOf: {
            "@type": "CreativeWorkSeries",
            name: article.series.name,
          },
          position: article.series.part,
        }
      : {}),
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildCollectionPageJsonLd(input: {
  name: string;
  description: string;
  url: string;
  items: Array<{ name: string; url: string }>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: siteConfig.locale,
    isPartOf: {
      "@id": `${siteConfig.url}/#website`,
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.items.length,
      itemListElement: input.items.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        url: item.url,
      })),
    },
  };
}

export function buildFaqJsonLd(faq: ArticleFaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildAuthorProfileJsonLd(author: AuthorProfile) {
  const authorUrl = absoluteUrl(`/author/${author.id}`);
  const sameAs = [author.github, author.twitter, author.website].filter(
    (link): link is string => Boolean(link),
  );

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: authorUrl,
    inLanguage: siteConfig.locale,
    mainEntity: {
      "@type": "Person",
      "@id": `${authorUrl}#person`,
      name: author.name,
      jobTitle: author.role,
      description: author.bio,
      url: authorUrl,
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  };
}
