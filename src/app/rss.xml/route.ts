import { getAllArticles } from "@/lib/markdown/content";
import { buildRssXml } from "@/lib/seo/feeds";

export const dynamic = "force-static";

export async function GET() {
  const articles = getAllArticles();
  const rssXml = buildRssXml(articles, { feedPath: "/rss.xml" });

  return new Response(rssXml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
