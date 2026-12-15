import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import rehypeShiki from "@shikijs/rehype";
import { toString as hastToString } from "hast-util-to-string";
import { visit } from "unist-util-visit";
import type { Element, Root, Text } from "hast";
import type { ShikiTransformer } from "shiki";
import type { HeadingItem } from "@/types/article";

const ALLOWED_IFRAME_PREFIXES = [
  "https://www.youtube.com/embed/",
  "https://www.youtube-nocookie.com/embed/",
  "https://player.vimeo.com/video/",
];

const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    "section",
    "figure",
    "figcaption",
    "video",
    "source",
    "iframe",
    "details",
    "summary",
    "mark",
    "kbd",
    "sup",
    "sub",
    "abbr",
    "math",
    "semantics",
    "mrow",
    "mi",
    "mo",
    "mn",
    "msup",
    "msub",
    "mfrac",
    "mtext",
    "annotation",
  ],
  attributes: {
    ...defaultSchema.attributes,
    "*": [
      ...(defaultSchema.attributes?.["*"] ?? []),
      "className",
      "class",
      "id",
      "ariaHidden",
      "ariaLabel",
      "data*",
    ],
    code: [...(defaultSchema.attributes?.code ?? []), "className", "data*"],
    pre: [...(defaultSchema.attributes?.pre ?? []), "className", "data*", "tabIndex"],
    span: [...(defaultSchema.attributes?.span ?? []), "className", "style", "data*"],
    div: [...(defaultSchema.attributes?.div ?? []), "className", "style", "data*"],
    input: [...(defaultSchema.attributes?.input ?? []), "type", "checked", "disabled"],
    img: [...(defaultSchema.attributes?.img ?? []), "src", "alt", "title", "width", "height", "loading", "decoding"],
    video: ["src", "poster", "controls", "playsInline", "preload", "width", "height", "loop", "muted"],
    source: ["src", "type"],
    iframe: ["src", "title", "width", "height", "allow", "allowFullScreen", "loading"],
    a: [...(defaultSchema.attributes?.a ?? []), "href", "title", "target", "rel", "ariaLabel"],
    th: [...(defaultSchema.attributes?.th ?? []), "align"],
    td: [...(defaultSchema.attributes?.td ?? []), "align"],
  },
};

function parseHighlightLines(meta: string): Set<number> {
  const highlighted = new Set<number>();
  const match = meta.match(/\{([^}]+)\}/);
  if (!match?.[1]) return highlighted;

  for (const part of match[1].split(",")) {
    const trimmed = part.trim();
    if (trimmed.includes("-")) {
      const [startStr, endStr] = trimmed.split("-");
      const start = Number.parseInt(startStr ?? "", 10);
      const end = Number.parseInt(endStr ?? "", 10);
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        for (let line = start; line <= end; line += 1) {
          highlighted.add(line);
        }
      }
    } else {
      const single = Number.parseInt(trimmed, 10);
      if (!Number.isNaN(single)) {
        highlighted.add(single);
      }
    }
  }

  return highlighted;
}

function parseTitleMeta(meta: string): string | undefined {
  const match = meta.match(/(?:title|filename)=["']([^"']+)["']/);
  return match?.[1];
}

function rehypePreserveCodeMeta() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName === "code" && node.data && "meta" in node.data && typeof node.data.meta === "string") {
        node.properties = {
          ...node.properties,
          dataMeta: node.data.meta,
        };
      }
    });
  };
}

function rehypeRestoreCodeMeta() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "code") return;
      const rawMeta = node.properties?.dataMeta ?? node.properties?.["data-meta"];
      if (typeof rawMeta === "string") {
        node.data = { ...node.data, meta: rawMeta };
        delete node.properties.dataMeta;
        delete node.properties["data-meta"];
      }
    });
  };
}

function createCodeBlockTransformer(): ShikiTransformer {
  return {
    name: "editorial-code-block",
    pre(node) {
      const rawMeta = this.options.meta?.__raw ?? "";
      const lang = this.options.lang || "text";
      const title = parseTitleMeta(rawMeta);
      const showLineNumbers = !rawMeta.includes("noLineNumbers");

      node.properties = {
        ...node.properties,
        "data-language": lang,
        "data-line-numbers": showLineNumbers ? "true" : "false",
        ...(title ? { "data-title": title } : {}),
      };
    },
    line(node, lineNumber) {
      const rawMeta = this.options.meta?.__raw ?? "";
      const highlighted = parseHighlightLines(rawMeta);
      node.properties = {
        ...node.properties,
        "data-line": String(lineNumber),
      };
      if (highlighted.has(lineNumber)) {
        node.properties["data-highlighted"] = "true";
      }
    },
  };
}

function rehypeMermaidBlocks() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || !parent || typeof index !== "number") return;
      const firstChild = node.children[0];
      if (!firstChild || firstChild.type !== "element" || firstChild.tagName !== "code") return;

      const classNames = Array.isArray(firstChild.properties?.className)
        ? (firstChild.properties.className as string[])
        : [];

      if (classNames.includes("language-mermaid")) {
        const source = hastToString(firstChild).trim();
        const encoded = Buffer.from(source, "utf8").toString("base64");
        parent.children[index] = {
          type: "element",
          tagName: "div",
          properties: {
            className: ["mermaid-diagram"],
            "data-mermaid-source": encoded,
          },
          children: [
            {
              type: "element",
              tagName: "pre",
              properties: { className: ["mermaid-fallback"] },
              children: [{ type: "text", value: source } satisfies Text],
            },
          ],
        };
      }
    });
  };
}

function getClassList(node: Element): string[] {
  const raw = node.properties?.className ?? node.properties?.class;
  if (Array.isArray(raw)) {
    return raw.map(String);
  }
  if (typeof raw === "string") {
    return raw.split(/\s+/).filter(Boolean);
  }
  return [];
}

function rehypeExtractHeadingsAndEnhance() {
  return (tree: Root, file: { data: Record<string, unknown> }) => {
    const headings: HeadingItem[] = [];
    visit(tree, "element", (node: Element, index, parent) => {
      // Collect headings for TOC & inject accessible copy-link anchor
      if (["h2", "h3", "h4"].includes(node.tagName)) {
        const id = typeof node.properties?.id === "string" ? node.properties.id : "";
        const text = hastToString(node).trim();
        const level = Number.parseInt(node.tagName.slice(1), 10) as 2 | 3 | 4;

        if (id && text) {
          headings.push({ id, text, level });
          node.properties = {
            ...node.properties,
            className: [
              ...getClassList(node),
              "editorial-heading",
            ],
          };
          node.children.push({
            type: "element",
            tagName: "a",
            properties: {
              href: `#${id}`,
              className: ["heading-anchor"],
              ariaLabel: `Copy link to section ${text}`,
              "data-copy-heading": id,
            },
            children: [{ type: "text", value: "#" }],
          });
        }
      }

      // Security & responsiveness for iframes
      if (node.tagName === "iframe" && parent && typeof index === "number") {
        const src = typeof node.properties?.src === "string" ? node.properties.src : "";
        const isAllowed = ALLOWED_IFRAME_PREFIXES.some((prefix) => src.startsWith(prefix));
        if (!isAllowed) {
          parent.children.splice(index, 1);
          return;
        }
        node.properties = {
          ...node.properties,
          loading: "lazy",
          allowFullScreen: true,
        };
      }

      // Wrap Shiki <pre> blocks in header + copy button container at build time
      if (node.tagName === "pre" && parent && typeof index === "number") {
        const classNames = getClassList(node);
        const alreadyWrapped =
          parent.type === "element" &&
          parent.tagName === "div" &&
          getClassList(parent).includes("code-block-wrapper");

        if (
          (classNames.includes("shiki") || typeof node.properties?.["data-language"] === "string") &&
          !alreadyWrapped
        ) {
          const lang =
            typeof node.properties?.["data-language"] === "string"
              ? node.properties["data-language"]
              : "text";
          const title =
            typeof node.properties?.["data-title"] === "string"
              ? node.properties["data-title"]
              : undefined;

          const metaChildren: Element[] = [
            {
              type: "element",
              tagName: "span",
              properties: { className: ["code-block-lang"] },
              children: [{ type: "text", value: lang } satisfies Text],
            },
          ];

          if (title) {
            metaChildren.push({
              type: "element",
              tagName: "span",
              properties: { className: ["code-block-title"] },
              children: [{ type: "text", value: title } satisfies Text],
            });
          }

          parent.children[index] = {
            type: "element",
            tagName: "div",
            properties: { className: ["code-block-wrapper"] },
            children: [
              {
                type: "element",
                tagName: "div",
                properties: { className: ["code-block-header"] },
                children: [
                  {
                    type: "element",
                    tagName: "div",
                    properties: { className: ["code-block-meta"] },
                    children: metaChildren,
                  },
                  {
                    type: "element",
                    tagName: "button",
                    properties: {
                      type: "button",
                      className: ["code-copy-btn"],
                      ariaLabel: `Copy ${lang} code snippet`,
                    },
                    children: [{ type: "text", value: "Copy" } satisfies Text],
                  },
                ],
              },
              node,
            ],
          };
          return;
        }
      }

      // Wrap tables for clean horizontal scrolling
      if (node.tagName === "table" && parent && typeof index === "number") {
        const alreadyWrapped =
          parent.type === "element" &&
          parent.tagName === "div" &&
          getClassList(parent).includes("table-scroll-wrapper");

        if (!alreadyWrapped) {
          parent.children[index] = {
            type: "element",
            tagName: "div",
            properties: { className: ["table-scroll-wrapper"] },
            children: [node],
          };
        }
      }

      // Enhance images with lazy loading and figure captions when title exists
      if (node.tagName === "img") {
        node.properties = {
          ...node.properties,
          loading: "lazy",
          decoding: "async",
        };
      }

      // External links open safely (skip same-origin absolute links)
      if (node.tagName === "a") {
        const href = typeof node.properties?.href === "string" ? node.properties.href : "";
        if (href.startsWith("http://") || href.startsWith("https://")) {
          const fallbackSiteUrl =
            process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
            (process.env.VERCEL_PROJECT_PRODUCTION_URL
              ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
              : process.env.VERCEL_URL
                ? `https://${process.env.VERCEL_URL}`
                : "http://localhost:3000");
          let isSameOrigin = false;
          try {
            isSameOrigin = new URL(href).origin === new URL(fallbackSiteUrl).origin;
          } catch {
            isSameOrigin = false;
          }
          if (!isSameOrigin) {
            node.properties = {
              ...node.properties,
              target: "_blank",
              rel: ["noopener", "noreferrer"],
            };
          }
        }
      }
    });
    file.data.headings = headings;
  };
}

type CalloutType = "note" | "tip" | "important" | "warning" | "caution";

const CALLOUT_LABELS: Record<CalloutType, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

const CALLOUT_SVG_PATHS: Record<CalloutType, string[]> = {
  note: ["M12 16v-4", "M12 8h.01"],
  tip: [
    "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5",
    "M9 18h6",
    "M10 22h4",
  ],
  important: ["M12 8v4", "M12 16h.01"],
  warning: [
    "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",
    "M12 9v4",
    "M12 17h.01",
  ],
  caution: [
    "M7.86 2h8.28L22 7.86v8.28L16.14 22H7.86L2 16.14V7.86z",
    "M12 8v4",
    "M12 16h.01",
  ],
};

function buildCalloutIcon(type: CalloutType): Element {
  const pathNodes: Element[] = CALLOUT_SVG_PATHS[type].map((d) => ({
    type: "element",
    tagName: "path",
    properties: { d },
    children: [],
  }));

  if (type === "note" || type === "important") {
    pathNodes.unshift({
      type: "element",
      tagName: "circle",
      properties: { cx: "12", cy: "12", r: "10" },
      children: [],
    });
  }

  return {
    type: "element",
    tagName: "svg",
    properties: {
      xmlns: "http://www.w3.org/2000/svg",
      width: "16",
      height: "16",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      ariaHidden: "true",
      className: ["callout-icon"],
    },
    children: pathNodes,
  };
}

function rehypeCalloutAdmonitions() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "blockquote") return;

      const firstParagraphIndex = node.children.findIndex(
        (child) => child.type === "element" && child.tagName === "p",
      );
      if (firstParagraphIndex === -1) return;

      const firstParagraph = node.children[firstParagraphIndex];
      if (!firstParagraph || firstParagraph.type !== "element") return;

      const firstTextNode = firstParagraph.children[0];
      if (!firstTextNode || firstTextNode.type !== "text") return;

      const match = firstTextNode.value.match(
        /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s*\n|\s+|$)/i,
      );
      if (!match?.[1]) return;

      const type = match[1].toLowerCase() as CalloutType;
      const remainder = firstTextNode.value.slice(match[0].length);
      if (remainder.length > 0) {
        firstTextNode.value = remainder;
      } else {
        firstParagraph.children.shift();
        if (
          firstParagraph.children[0]?.type === "element" &&
          firstParagraph.children[0].tagName === "br"
        ) {
          firstParagraph.children.shift();
        }
      }

      if (firstParagraph.children.length === 0) {
        node.children.splice(firstParagraphIndex, 1);
      }

      const titleElement: Element = {
        type: "element",
        tagName: "div",
        properties: { className: ["callout-title"] },
        children: [
          buildCalloutIcon(type),
          { type: "text", value: CALLOUT_LABELS[type] } satisfies Text,
        ],
      };

      const bodyElement: Element = {
        type: "element",
        tagName: "div",
        properties: { className: ["callout-body"] },
        children: node.children,
      };

      node.tagName = "aside";
      node.properties = {
        ...node.properties,
        className: ["callout", `callout-${type}`],
        "data-callout": type,
      };
      node.children = [titleElement, bodyElement];
    });
  };
}

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypePreserveCodeMeta)
  .use(rehypeRaw)
  .use(rehypeSanitize, sanitizeSchema)
  .use(rehypeRestoreCodeMeta)
  .use(rehypeKatex)
  .use(rehypeSlug)
  .use(rehypeCalloutAdmonitions)
  .use(rehypeMermaidBlocks)
  .use(rehypeShiki, {
    themes: {
      light: "github-light",
      dark: "github-dark-default",
    },
    defaultColor: false,
    transformers: [createCodeBlockTransformer()],
  })
  .use(rehypeExtractHeadingsAndEnhance)
  .use(rehypeStringify)
  .freeze();

export async function renderMarkdownToHtml(markdown: string): Promise<{
  html: string;
  headings: HeadingItem[];
}> {
  const file = await markdownProcessor.process(markdown);
  const headings = Array.isArray(file.data.headings)
    ? (file.data.headings as HeadingItem[])
    : [];

  return {
    html: String(file),
    headings,
  };
}
