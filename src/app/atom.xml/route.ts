import { getAllArticles } from "@/lib/markdown/content";
import { buildAtomXml } from "@/lib/seo/feeds";

export const dynamic = "force-static";

export async function GET() {
  const articles = getAllArticles();
  const atomXml = buildAtomXml(articles, { feedPath: "/atom.xml" });

  return new Response(atomXml, {
    headers: {
      "Content-Type": "application/atom+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
