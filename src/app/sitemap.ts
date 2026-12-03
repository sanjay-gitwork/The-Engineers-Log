import type { MetadataRoute } from "next";
import {
  getAllArticles,
  getAllAuthors,
  getAllCategories,
  getAllTags,
} from "@/lib/markdown/content";
import { absoluteUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  const articles = getAllArticles();
  const categories = getAllCategories();
  const tags = getAllTags();
  const authorSlugs = new Set<string>(getAllAuthors().map((a) => a.id));
  for (const article of articles) {
    authorSlugs.add(article.authorSlug);
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrl("/categories"),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/about"),
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
    url: absoluteUrl(`/articles/${article.slug}`),
    lastModified: new Date(article.updated ?? article.date),
    changeFrequency: "monthly",
    priority: 0.85,
    images: [absoluteUrl(article.cover ?? `/articles/${article.slug}/opengraph-image`)],
  }));

  const categoryRoutes: MetadataRoute.Sitemap = categories.flatMap((category) => [
    {
      url: absoluteUrl(`/category/${category.slug}`),
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.75,
    },
    ...category.subcategories.map((sub) => ({
      url: absoluteUrl(`/category/${category.slug}/${sub.slug}`),
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]);

  const tagRoutes: MetadataRoute.Sitemap = tags.map((tag) => ({
    url: absoluteUrl(`/tag/${tag.slug}`),
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 0.65,
  }));

  const authorRoutes: MetadataRoute.Sitemap = Array.from(authorSlugs).map((slug) => ({
    url: absoluteUrl(`/author/${slug}`),
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.65,
  }));

  return [
    ...staticRoutes,
    ...articleRoutes,
    ...categoryRoutes,
    ...tagRoutes,
    ...authorRoutes,
  ];
}
