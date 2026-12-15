import { siteConfig } from "@/config/site";
import { getAllRawArticles } from "@/lib/markdown/content";
import { absoluteUrl } from "@/lib/utils";

export const dynamic = "force-static";

export async function GET() {
  const records = getAllRawArticles();

  const sections = records.map(({ summary, rawContent }) => {
    const url = absoluteUrl(`/articles/${summary.slug}`);
    const rawUrl = absoluteUrl(`/articles/${summary.slug}/raw`);
    const sectionHeader = [
      `================================================================================`,
      `TITLE: ${summary.title}`,
      `URL: ${url}`,
      `RAW: ${rawUrl}`,
      `CATEGORY: ${summary.category}${summary.subcategory ? ` / ${summary.subcategory}` : ""}`,
      `AUTHOR: ${summary.author}`,
      `PUBLISHED: ${summary.date}${summary.updated ? ` | UPDATED: ${summary.updated}` : ""}`,
      `TAGS: ${summary.tags.join(", ")}`,
      `SUMMARY: ${summary.description}`,
      `================================================================================`,
    ].join("\n");

    return `${sectionHeader}\n\n${rawContent.trim()}\n`;
  });

  const body = [
    `# ${siteConfig.name} — Full Publication Corpus`,
    `> ${siteConfig.description}`,
    `Total Published Articles: ${records.length}`,
    "",
    ...sections,
  ].join("\n\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
