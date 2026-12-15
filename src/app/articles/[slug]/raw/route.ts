import fs from "node:fs";
import path from "node:path";
import { getAllArticles } from "@/lib/markdown/content";

export function generateStaticParams() {
  return getAllArticles().map((article) => ({ slug: article.slug }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const article = getAllArticles().find((item) => item.slug === slug);

  if (!article) {
    return new Response("Article not found", { status: 404 });
  }

  const filePath = path.join(process.cwd(), "content", "articles", ...article.fileName.split("/"));
  if (!fs.existsSync(filePath)) {
    return new Response("Markdown source not found", { status: 404 });
  }

  const rawMarkdown = fs.readFileSync(filePath, "utf8");

  return new Response(rawMarkdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${article.slug}.md"`,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
