import { NextResponse } from "next/server";
import { getAllArticles } from "@/lib/markdown/content";
import { buildJsonFeed } from "@/lib/seo/feeds";

export const dynamic = "force-static";

export async function GET() {
  const articles = getAllArticles();
  const feed = buildJsonFeed(articles, { feedPath: "/feed.json" });

  return NextResponse.json(feed, {
    headers: {
      "Content-Type": "application/feed+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
