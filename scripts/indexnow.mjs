import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { collectMarkdownFiles } from "../src/lib/markdown/files.ts";
import { slugify } from "../src/lib/slugify.ts";

const ARTICLES_DIR = path.join(process.cwd(), "content", "articles");
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const apiKey = process.env.INDEXNOW_KEY?.trim();
const keyLocation =
  process.env.INDEXNOW_KEY_LOCATION?.trim() || (apiKey ? `${siteUrl}/${apiKey}.txt` : "");
const isDryRun = process.argv.includes("--dry-run") || !apiKey;

if (!fs.existsSync(ARTICLES_DIR)) {
  console.error(`Missing articles directory: ${ARTICLES_DIR}`);
  process.exit(1);
}

const files = collectMarkdownFiles(ARTICLES_DIR);
const urlList = [];

for (const fileName of files) {
  const raw = fs.readFileSync(path.join(ARTICLES_DIR, ...fileName.split("/")), "utf8");
  const parsed = matter(raw);

  const slug =
    typeof parsed.data?.slug === "string" && parsed.data.slug
      ? parsed.data.slug
      : slugify(path.posix.basename(fileName, ".md"));
  urlList.push(`${siteUrl}/articles/${slug}`);
}

const host = new URL(siteUrl).host;
const payload = {
  host,
  key: apiKey || "<INDEXNOW_KEY>",
  keyLocation: keyLocation || `${siteUrl}/<INDEXNOW_KEY>.txt`,
  urlList,
};

if (isDryRun) {
  console.log("[IndexNow dry-run] Set INDEXNOW_KEY in .env to submit live pings.");
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(payload),
});

if (!response.ok) {
  const body = await response.text();
  console.error(`IndexNow submission failed (${response.status}): ${body}`);
  process.exit(1);
}

console.log(`IndexNow ping succeeded (${response.status}) for ${urlList.length} URL(s).`);
