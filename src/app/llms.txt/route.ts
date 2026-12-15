import { siteConfig } from "@/config/site";
import { getAllArticles, getAllCategories } from "@/lib/markdown/content";
import { absoluteUrl } from "@/lib/utils";

export const dynamic = "force-static";

export async function GET() {
  const articles = getAllArticles();
  const categories = getAllCategories();

  const activeCategories = categories.filter((cat) => cat.count > 0);
  const lines: string[] = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    "## Publication Feeds & Index",
    "",
    `- [Home](${absoluteUrl("/")}): Complete archive of published essays.`,
    `- [Categories](${absoluteUrl("/categories")}): Active engineering categories and subcategories.`,
    `- [RSS 2.0 Feed](${absoluteUrl("/rss.xml")}): Full RSS syndication feed.`,
    `- [Atom 1.0 Feed](${absoluteUrl("/atom.xml")}): Full Atom syndication feed.`,
    `- [JSON Feed](${absoluteUrl("/feed.json")}): Machine-readable JSON Feed 1.1.`,
    `- [Full Corpus Markdown](${absoluteUrl("/llms-full.txt")}): Concatenated Markdown content of all published articles.`,
    "",
    "## Categories",
    "",
    ...activeCategories.map(
      (cat) =>
        `- [${cat.name}](${absoluteUrl(`/category/${cat.slug}`)}): ${cat.description} (${cat.count} articles)`,
    ),
    "",
    "## Articles (Raw Markdown Sources)",
    "",
    ...articles.map(
      (article) =>
        `- [${article.title}](${absoluteUrl(`/articles/${article.slug}/raw`)}) — ${article.category}${article.subcategory ? ` / ${article.subcategory}` : ""} (${article.date}): ${article.description}`,
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
