import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import {
  getAllArticles,
  getAllCategories,
  getAllTags,
} from "@/lib/markdown/content";
import { absoluteUrl } from "@/lib/utils";
import type { ArticleSummary } from "@/types/article";

function getLatestDate(articles: ArticleSummary[]): Date | undefined {
  let latestMs = 0;
  for (const article of articles) {
    const ms = new Date(article.updated ?? article.date).getTime();
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms;
    }
  }
  return latestMs > 0 ? new Date(latestMs) : undefined;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const articles = getAllArticles();
  const categories = getAllCategories();
  const tags = getAllTags();
  const siteLastModified = getLatestDate(articles);

  const authorArticlesMap = new Map<string, ArticleSummary[]>();
  for (const article of articles) {
    const list = authorArticlesMap.get(article.authorSlug) ?? [];
    list.push(article);
    authorArticlesMap.set(article.authorSlug, list);
  }

  const hasActiveCategories = categories.some((cat) => cat.count > 0);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      ...(siteLastModified ? { lastModified: siteLastModified } : {}),
      changeFrequency: "weekly",
      priority: 1,
    },
    ...(hasActiveCategories
      ? [
          {
            url: absoluteUrl("/categories"),
            ...(siteLastModified ? { lastModified: siteLastModified } : {}),
            changeFrequency: "weekly" as const,
            priority: 0.8,
          },
        ]
      : []),
    {
      url: absoluteUrl("/about"),
      ...(siteLastModified ? { lastModified: siteLastModified } : {}),
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  const articleRoutes: MetadataRoute.Sitemap = articles
    .filter((article) => !article.canonicalUrl || article.canonicalUrl.startsWith(siteConfig.url))
    .map((article) => ({
      url: absoluteUrl(`/articles/${article.slug}`),
      lastModified: new Date(article.updated ?? article.date),
      changeFrequency: "monthly",
      priority: 0.85,
      images: [absoluteUrl(`/articles/${article.slug}/opengraph-image`)],
    }));

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((category) => category.count > 0)
    .flatMap((category) => {
      const catArticles = articles.filter((a) => a.categorySlug === category.slug);
      const catLastModified = getLatestDate(catArticles);

      return [
        {
          url: absoluteUrl(`/category/${category.slug}`),
          ...(catLastModified ? { lastModified: catLastModified } : {}),
          changeFrequency: "weekly" as const,
          priority: 0.75,
        },
        ...category.subcategories
          .filter((sub) => sub.count > 0)
          .map((sub) => {
            const subArticles = catArticles.filter((a) => a.subcategorySlug === sub.slug);
            const subLastModified = getLatestDate(subArticles);
            return {
              url: absoluteUrl(`/category/${category.slug}/${sub.slug}`),
              ...(subLastModified ? { lastModified: subLastModified } : {}),
              changeFrequency: "weekly" as const,
              priority: 0.7,
            };
          }),
      ];
    });

  const tagRoutes: MetadataRoute.Sitemap = tags
    .filter((tag) => tag.count >= 2)
    .map((tag) => {
      const tagArticles = articles.filter((a) =>
        a.tagSlugs.some((item) => item.slug === tag.slug),
      );
      const tagLastModified = getLatestDate(tagArticles);
      return {
        url: absoluteUrl(`/tag/${tag.slug}`),
        ...(tagLastModified ? { lastModified: tagLastModified } : {}),
        changeFrequency: "weekly",
        priority: 0.65,
      };
    });

  const authorRoutes: MetadataRoute.Sitemap = Array.from(authorArticlesMap.entries()).map(
    ([slug, authorArticles]) => {
      const authorLastModified = getLatestDate(authorArticles);
      return {
        url: absoluteUrl(`/author/${slug}`),
        ...(authorLastModified ? { lastModified: authorLastModified } : {}),
        changeFrequency: "monthly",
        priority: 0.65,
      };
    },
  );

  return [
    ...staticRoutes,
    ...articleRoutes,
    ...categoryRoutes,
    ...tagRoutes,
    ...authorRoutes,
  ];
}
