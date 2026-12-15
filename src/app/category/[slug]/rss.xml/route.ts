import { siteConfig } from "@/config/site";
import { getAllCategories, getArticlesByCategory } from "@/lib/markdown/content";
import { buildRssXml } from "@/lib/seo/feeds";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getAllCategories()
    .filter((cat) => cat.count > 0)
    .map((cat) => ({ slug: cat.slug }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const { category, articles } = getArticlesByCategory(slug);

  if (!category || articles.length === 0) {
    return new Response("Category RSS feed not found", { status: 404 });
  }

  const rssXml = buildRssXml(articles, {
    title: `${siteConfig.name} — ${category.name}`,
    description: category.description,
    feedPath: `/category/${category.slug}/rss.xml`,
    sitePath: `/category/${category.slug}`,
  });

  return new Response(rssXml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
