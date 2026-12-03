import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import sharp from "sharp";

const ARTICLES_DIR = path.join(process.cwd(), "content", "articles");
const PUBLIC_DIR = path.join(process.cwd(), "public");

const CATEGORY_PALETTES = {
  Web: { accent: "#3b82f6", bg1: "#090d16", bg2: "#131c31", pattern: "grid" },
  Programming: { accent: "#60a5fa", bg1: "#0a0f1a", bg2: "#172554", pattern: "nodes" },
  AI: { accent: "#34d399", bg1: "#071310", bg2: "#0f2922", pattern: "nodes" },
  Cloud: { accent: "#38bdf8", bg1: "#08121a", bg2: "#0c283d", pattern: "layers" },
  Engineering: { accent: "#f59e0b", bg1: "#141008", bg2: "#291e0b", pattern: "grid" },
  Tooling: { accent: "#fb7185", bg1: "#160a0e", bg2: "#2f111b", pattern: "nodes" },
  Security: { accent: "#f43f5e", bg1: "#18090e", bg2: "#31101b", pattern: "grid" },
  Data: { accent: "#14b8a6", bg1: "#061312", bg2: "#0d2927", pattern: "layers" },
  OpenSource: { accent: "#a78bfa", bg1: "#0d0a18", bg2: "#231942", pattern: "nodes" },
  Systems: { accent: "#22d3ee", bg1: "#061217", bg2: "#0b2530", pattern: "layers" },
};

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTitleLines(title, maxCharsPerLine = 26) {
  const words = title.split(/\s+/);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function buildSvg({ tag, title, palette }) {
  const safeTag = escapeXml(tag);
  const lines = wrapTitleLines(title);
  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="84" y="${250 + idx * 62}" fill="#f8fafc" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="48" font-weight="700" letter-spacing="-1">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const lineY = 250 + lines.length * 62 - 20;

  const decoration =
    palette.pattern === "nodes"
      ? `
        <g stroke="${palette.accent}" stroke-opacity="0.35" stroke-width="1.5" fill="none">
          <path d="M780 120 L940 220 L1080 160 L1140 310" />
          <path d="M780 120 L860 320 L1040 380 L1140 310" />
          <path d="M860 320 L940 220" />
        </g>
        <g fill="${palette.accent}">
          <circle cx="780" cy="120" r="6" />
          <circle cx="940" cy="220" r="8" />
          <circle cx="1080" cy="160" r="6" />
          <circle cx="1140" cy="310" r="7" />
          <circle cx="860" cy="320" r="6" />
          <circle cx="1040" cy="380" r="5" />
        </g>`
      : palette.pattern === "layers"
        ? `
        <g fill="none" stroke="${palette.accent}" stroke-opacity="0.35" stroke-width="1.5">
          <rect x="760" y="130" width="340" height="84" rx="14" />
          <rect x="790" y="240" width="340" height="84" rx="14" stroke-opacity="0.55" />
          <rect x="820" y="350" width="340" height="84" rx="14" stroke-opacity="0.8" />
        </g>`
        : `
        <g stroke="${palette.accent}" stroke-opacity="0.3" stroke-width="1.5" fill="none">
          <circle cx="960" cy="320" r="180" />
          <circle cx="960" cy="320" r="120" stroke-opacity="0.5" />
          <circle cx="960" cy="320" r="60" stroke-opacity="0.8" />
        </g>`;

  const badgeWidth = Math.max(180, safeTag.length * 10 + 48);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.bg1}" />
      <stop offset="100%" stop-color="${palette.bg2}" />
    </linearGradient>
    <pattern id="dots" width="32" height="32" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="#ffffff" fill-opacity="0.08" />
    </pattern>
  </defs>
  <rect width="1200" height="675" fill="url(#bg)" />
  <rect width="1200" height="675" fill="url(#dots)" />
  ${decoration}
  <rect x="84" y="96" width="${badgeWidth}" height="34" rx="8" fill="${palette.accent}" fill-opacity="0.16" stroke="${palette.accent}" stroke-opacity="0.45" />
  <text x="104" y="118" fill="${palette.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" letter-spacing="1.6">${safeTag}</text>
  ${titleSvg}
  <line x1="84" y1="${lineY}" x2="220" y2="${lineY}" stroke="${palette.accent}" stroke-width="4" stroke-linecap="round" />
  <text x="84" y="565" fill="#94a3b8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18">THE ENGINEER&apos;S LOG · TECHNICAL PUBLICATION</text>
</svg>`;
}

const files = fs.readdirSync(ARTICLES_DIR).filter((f) => f.endsWith(".md")).sort();
let generatedCount = 0;

for (const file of files) {
  const raw = fs.readFileSync(path.join(ARTICLES_DIR, file), "utf8");
  const { data } = matter(raw);
  if (typeof data?.cover !== "string" || !data.cover.startsWith("/images/")) {
    continue;
  }

  const outPath = path.join(PUBLIC_DIR, data.cover.replace(/^\/+/, ""));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const category = String(data.category || "Engineering");
  const subcategory = data.subcategory ? String(data.subcategory) : "";
  const tag = subcategory ? `${category.toUpperCase()} / ${subcategory.toUpperCase()}` : category.toUpperCase();
  const palette = CATEGORY_PALETTES[category] ?? CATEGORY_PALETTES.Engineering;

  const svg = buildSvg({
    tag,
    title: String(data.title || file.replace(/\.md$/, "")),
    palette,
  });

  await sharp(Buffer.from(svg, "utf8")).webp({ quality: 88 }).toFile(outPath);
  generatedCount += 1;
}

console.log(`Generated ${generatedCount} WebP cover image(s) from Markdown frontmatter.`);
