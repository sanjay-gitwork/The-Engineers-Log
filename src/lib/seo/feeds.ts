import { siteConfig } from "@/config/site";
import { absoluteUrl } from "@/lib/utils";
import type { ArticleSummary } from "@/types/article";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface FeedOptions {
  title?: string;
  description?: string;
  feedPath: string;
  sitePath?: string;
}

export function buildRssXml(articles: ArticleSummary[], options: FeedOptions): string {
  const title = options.title ?? siteConfig.name;
  const description = options.description ?? siteConfig.description;
  const feedUrl = absoluteUrl(options.feedPath);
  const siteUrl = absoluteUrl(options.sitePath ?? "/");
  const lastUpdated = articles[0]
    ? new Date(articles[0].updated ?? articles[0].date).toUTCString()
    : new Date().toUTCString();

  const itemsXml = articles
    .map((article) => {
      const link = absoluteUrl(`/articles/${article.slug}`);
      const pubDate = new Date(article.date).toUTCString();
      const categoriesXml = [article.category, ...article.tags]
        .map((cat) => `<category>${escapeXml(cat)}</category>`)
        .join("");

      return `
    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(article.description)}</description>
      <pubDate>${pubDate}</pubDate>
      <author>${escapeXml(article.author)}</author>
      ${categoriesXml}
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(description)}</description>
    <language>en-us</language>
    <lastBuildDate>${lastUpdated}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
    ${itemsXml}
  </channel>
</rss>`;
}

export function buildAtomXml(articles: ArticleSummary[], options: FeedOptions): string {
  const title = options.title ?? siteConfig.name;
  const description = options.description ?? siteConfig.description;
  const feedUrl = absoluteUrl(options.feedPath);
  const siteUrl = absoluteUrl(options.sitePath ?? "/");
  const updatedIso = articles[0]
    ? new Date(articles[0].updated ?? articles[0].date).toISOString()
    : new Date().toISOString();

  const entriesXml = articles
    .map((article) => {
      const link = absoluteUrl(`/articles/${article.slug}`);
      const publishedIso = new Date(article.date).toISOString();
      const entryUpdatedIso = new Date(article.updated ?? article.date).toISOString();
      const categoriesXml = [article.category, ...article.tags]
        .map((cat) => `<category term="${escapeXml(cat)}" />`)
        .join("\n      ");

      return `
  <entry>
    <id>${escapeXml(link)}</id>
    <title>${escapeXml(article.title)}</title>
    <link href="${escapeXml(link)}" rel="alternate" type="text/html" />
    <published>${publishedIso}</published>
    <updated>${entryUpdatedIso}</updated>
    <author>
      <name>${escapeXml(article.author)}</name>
    </author>
    <summary>${escapeXml(article.description)}</summary>
    ${categoriesXml}
  </entry>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${escapeXml(siteUrl)}</id>
  <title>${escapeXml(title)}</title>
  <subtitle>${escapeXml(description)}</subtitle>
  <updated>${updatedIso}</updated>
  <link href="${escapeXml(siteUrl)}" rel="alternate" type="text/html" />
  <link href="${escapeXml(feedUrl)}" rel="self" type="application/atom+xml" />
  ${entriesXml}
</feed>`;
}

export function buildJsonFeed(articles: ArticleSummary[], options: FeedOptions) {
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: options.title ?? siteConfig.name,
    home_page_url: absoluteUrl(options.sitePath ?? "/"),
    feed_url: absoluteUrl(options.feedPath),
    description: options.description ?? siteConfig.description,
    language: siteConfig.locale,
    items: articles.map((article) => {
      const url = absoluteUrl(`/articles/${article.slug}`);
      return {
        id: url,
        url,
        title: article.title,
        summary: article.description,
        date_published: new Date(article.date).toISOString(),
        date_modified: new Date(article.updated ?? article.date).toISOString(),
        authors: [
          {
            name: article.author,
            url: absoluteUrl(`/author/${article.authorSlug}`),
          },
        ],
        tags: [article.category, ...article.tags],
        image: absoluteUrl(`/articles/${article.slug}/opengraph-image`),
      };
    }),
  };
}
