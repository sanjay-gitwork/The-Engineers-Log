import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import { visit } from "unist-util-visit";
import { slugify } from "../src/lib/slugify.ts";

const ARTICLES_DIR = path.join(process.cwd(), "content", "articles");
const AUTHORS_DIR = path.join(process.cwd(), "content", "authors");
const PUBLIC_DIR = path.join(process.cwd(), "public");

const STATIC_ROUTES = new Set([
  "/",
  "/categories",
  "/bookmarks",
  "/about",
  "/rss.xml",
  "/atom.xml",
  "/feed.json",
  "/sitemap.xml",
  "/robots.txt",
  "/llms.txt",
  "/llms-full.txt",
]);

async function extractHeadingIdsAndRefs(markdownBody) {
  const headingIds = new Set();
  const links = [];
  const images = [];

  const mdast = unified().use(remarkParse).use(remarkGfm).parse(markdownBody);

  visit(mdast, (node) => {
    if (node.type === "link" && typeof node.url === "string") {
      links.push(node.url);
    }
    if (node.type === "image" && typeof node.url === "string") {
      images.push(node.url);
    }
    if (node.type === "html" && typeof node.value === "string") {
      for (const m of node.value.matchAll(/href=["']([^"']+)["']/gi)) {
        if (m[1]) links.push(m[1]);
      }
      for (const m of node.value.matchAll(/src=["']([^"']+)["']/gi)) {
        if (m[1]) images.push(m[1]);
      }
    }
  });

  const hast = await unified()
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeSlug)
    .run(mdast);

  visit(hast, "element", (node) => {
    if (["h1", "h2", "h3", "h4", "h5", "h6"].includes(node.tagName)) {
      const id = node.properties?.id;
      if (typeof id === "string" && id.length > 0) {
        headingIds.add(id);
      }
    }
  });

  return { headingIds, links, images };
}

async function main() {
  if (!fs.existsSync(ARTICLES_DIR)) {
    console.error(`[ERROR] Articles directory not found: ${ARTICLES_DIR}`);
    process.exit(1);
  }

  const authorSlugs = new Set();
  if (fs.existsSync(AUTHORS_DIR)) {
    for (const file of fs.readdirSync(AUTHORS_DIR).filter((f) => f.endsWith(".json"))) {
      const data = JSON.parse(fs.readFileSync(path.join(AUTHORS_DIR, file), "utf8"));
      if (data.id) authorSlugs.add(String(data.id).toLowerCase());
      if (data.name) authorSlugs.add(slugify(data.name));
    }
  }

  const files = fs.readdirSync(ARTICLES_DIR).filter((f) => f.endsWith(".md")).sort();
  const articleMap = new Map();
  const incomingLinks = new Map();
  const categorySlugs = new Set();
  const subcategoryPairs = new Set();
  const tagSlugs = new Set();

  for (const fileName of files) {
    const raw = fs.readFileSync(path.join(ARTICLES_DIR, fileName), "utf8");
    const parsed = matter(raw);
    const fm = parsed.data ?? {};
    const slug = fm.slug ?? slugify(fileName.replace(/\.md$/i, ""));

    const catSlug = typeof fm.category === "string" ? slugify(fm.category) : "";
    const subSlug = typeof fm.subcategory === "string" ? slugify(fm.subcategory) : "";

    if (catSlug) {
      categorySlugs.add(catSlug);
      if (subSlug) {
        subcategoryPairs.add(`${catSlug}/${subSlug}`);
      }
    }
    if (Array.isArray(fm.tags)) {
      for (const tag of fm.tags) {
        tagSlugs.add(slugify(tag));
      }
    }
    if (typeof fm.author === "string") {
      authorSlugs.add(slugify(fm.author));
    }

    const { headingIds, links, images } = await extractHeadingIdsAndRefs(parsed.content);
    articleMap.set(slug, {
      slug,
      fileName,
      title: typeof fm.title === "string" ? fm.title : slug,
      category: typeof fm.category === "string" ? fm.category : "",
      categorySlug: catSlug,
      subcategory: typeof fm.subcategory === "string" ? fm.subcategory : "",
      subcategorySlug: subSlug,
      cover: typeof fm.cover === "string" ? fm.cover : undefined,
      headingIds,
      links,
      images,
    });
    incomingLinks.set(slug, 0);
  }

  let brokenCount = 0;
  let checkedLinks = 0;
  let checkedImages = 0;

  const checkPublicAsset = (assetPath, sourceFile, kind) => {
    const cleanPath = assetPath.split("#")[0].split("?")[0];
    const resolved = path.join(PUBLIC_DIR, cleanPath.replace(/^\/+/, ""));
    if (!fs.existsSync(resolved)) {
      console.error(`[BROKEN ${kind}] ${sourceFile} -> "${assetPath}" not found in public/`);
      brokenCount += 1;
    }
  };

  for (const [slug, entry] of articleMap.entries()) {
    if (entry.cover && entry.cover.startsWith("/")) {
      checkedImages += 1;
      checkPublicAsset(entry.cover, entry.fileName, "COVER");
    }

    for (const imgUrl of entry.images) {
      if (imgUrl.startsWith("http://") || imgUrl.startsWith("https://") || imgUrl.startsWith("data:")) {
        continue;
      }
      checkedImages += 1;
      if (imgUrl.startsWith("/")) {
        checkPublicAsset(imgUrl, entry.fileName, "IMAGE");
      } else {
        const relativePath = path.resolve(ARTICLES_DIR, imgUrl);
        if (!fs.existsSync(relativePath)) {
          console.error(`[BROKEN IMAGE] ${entry.fileName} -> "${imgUrl}" not found`);
          brokenCount += 1;
        }
      }
    }

    for (const rawHref of entry.links) {
      if (
        rawHref.startsWith("http://") ||
        rawHref.startsWith("https://") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:")
      ) {
        continue;
      }

      checkedLinks += 1;
      const [pathPartRaw, hashPart] = rawHref.split("#");
      const pathPart = (pathPartRaw ?? "").split("?")[0];

      if (pathPart === "" && hashPart) {
        if (!entry.headingIds.has(hashPart)) {
          console.error(
            `[BROKEN ANCHOR] ${entry.fileName} -> "#${hashPart}" does not match any heading in ${slug}`,
          );
          brokenCount += 1;
        }
        continue;
      }

      const normalizedPath = pathPart.length > 1 ? pathPart.replace(/\/+$/, "") : pathPart;

      if (STATIC_ROUTES.has(normalizedPath)) {
        continue;
      }

      const articleMatch = normalizedPath.match(/^\/articles\/([a-z0-9-]+)(?:\/raw)?$/);
      if (articleMatch?.[1]) {
        const targetSlug = articleMatch[1];
        const targetArticle = articleMap.get(targetSlug);
        if (!targetArticle) {
          console.error(`[BROKEN LINK] ${entry.fileName} -> "${rawHref}" (article not found)`);
          brokenCount += 1;
        } else {
          if (targetSlug !== slug) {
            incomingLinks.set(targetSlug, (incomingLinks.get(targetSlug) ?? 0) + 1);
          }
          if (hashPart && !targetArticle.headingIds.has(hashPart)) {
            console.error(
              `[BROKEN ANCHOR] ${entry.fileName} -> "${rawHref}" (heading "#${hashPart}" not found in target article)`,
            );
            brokenCount += 1;
          }
        }
        continue;
      }

      const subcategoryMatch = normalizedPath.match(/^\/category\/([a-z0-9-]+)\/([a-z0-9-]+)$/);
      if (subcategoryMatch?.[1] && subcategoryMatch[2] && subcategoryMatch[2] !== "rss.xml") {
        const pair = `${subcategoryMatch[1]}/${subcategoryMatch[2]}`;
        if (!subcategoryPairs.has(pair)) {
          console.error(`[BROKEN LINK] ${entry.fileName} -> "${rawHref}" (subcategory not found)`);
          brokenCount += 1;
        }
        continue;
      }

      const categoryMatch = normalizedPath.match(/^\/category\/([a-z0-9-]+)(?:\/rss\.xml)?$/);
      if (categoryMatch?.[1]) {
        if (!categorySlugs.has(categoryMatch[1])) {
          console.error(`[BROKEN LINK] ${entry.fileName} -> "${rawHref}" (category not found)`);
          brokenCount += 1;
        }
        continue;
      }

      const tagMatch = normalizedPath.match(/^\/tag\/([a-z0-9-]+)$/);
      if (tagMatch?.[1]) {
        if (!tagSlugs.has(tagMatch[1])) {
          console.error(`[BROKEN LINK] ${entry.fileName} -> "${rawHref}" (tag not found)`);
          brokenCount += 1;
        }
        continue;
      }

      const authorMatch = normalizedPath.match(/^\/author\/([a-z0-9-]+)$/);
      if (authorMatch?.[1]) {
        if (!authorSlugs.has(authorMatch[1])) {
          console.error(`[BROKEN LINK] ${entry.fileName} -> "${rawHref}" (author not found)`);
          brokenCount += 1;
        }
        continue;
      }

      if (normalizedPath.startsWith("/")) {
        const publicCandidate = path.join(PUBLIC_DIR, normalizedPath.replace(/^\/+/, ""));
        if (!fs.existsSync(publicCandidate)) {
          console.error(`[BROKEN LINK] ${entry.fileName} -> "${rawHref}" (unknown route or asset)`);
          brokenCount += 1;
        }
      }
    }
  }

  if (brokenCount > 0) {
    console.error(
      `\nLink check failed: ${brokenCount} broken reference(s) across ${files.length} Markdown file(s).`,
    );
    process.exit(1);
  }

  console.log(
    `Link check passed: ${files.length} Markdown file(s), ${checkedLinks} internal link(s), and ${checkedImages} image(s) verified.`,
  );

  // Orphan & Related-Topic Cross-Link Suggestions
  const allEntries = Array.from(articleMap.values());
  const orphans = allEntries.filter((item) => (incomingLinks.get(item.slug) ?? 0) === 0);

  if (orphans.length > 0) {
    console.log(`\n[SEO SUGGESTION] ${orphans.length} orphan article(s) with 0 incoming Markdown links:`);
    for (const orphan of orphans) {
      const sibling = allEntries.find(
        (candidate) =>
          candidate.slug !== orphan.slug &&
          (candidate.categorySlug === orphan.categorySlug ||
            (orphan.subcategorySlug && candidate.subcategorySlug === orphan.subcategorySlug)),
      );
      const hint = sibling
        ? `suggest linking from "${sibling.fileName}" -> [${orphan.title}](/articles/${orphan.slug})`
        : `consider linking to /articles/${orphan.slug} from a related guide`;
      console.log(`  - ${orphan.fileName} (${orphan.category}): ${hint}`);
    }
  }
}

main();
