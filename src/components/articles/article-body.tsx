"use client";

import * as React from "react";
import { useTheme } from "next-themes";

function decodeBase64Utf8(base64: string): string {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function ArticleBody({ html }: { html: string }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();

  // Enhance Shiki code blocks with header bar + language label + copy button, and heading link copy
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const preNodes = Array.from(container.querySelectorAll<HTMLPreElement>("pre.shiki"));
    for (const pre of preNodes) {
      if (pre.parentElement?.classList.contains("code-block-wrapper")) {
        continue;
      }

      const wrapper = document.createElement("div");
      wrapper.className = "code-block-wrapper";

      const header = document.createElement("div");
      header.className = "code-block-header";

      const meta = document.createElement("div");
      meta.className = "code-block-meta";

      const lang = pre.getAttribute("data-language") || "text";
      const title = pre.getAttribute("data-title");

      const langBadge = document.createElement("span");
      langBadge.className = "code-block-lang";
      langBadge.textContent = lang;
      meta.appendChild(langBadge);

      if (title) {
        const titleSpan = document.createElement("span");
        titleSpan.className = "code-block-title";
        titleSpan.textContent = title;
        meta.appendChild(titleSpan);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "code-copy-btn";
      copyBtn.textContent = "Copy";
      copyBtn.setAttribute("aria-label", `Copy ${lang} code snippet`);

      copyBtn.addEventListener("click", async () => {
        const codeEl = pre.querySelector("code");
        const rawCode = codeEl?.textContent ?? pre.textContent ?? "";
        try {
          await navigator.clipboard.writeText(rawCode);
          copyBtn.textContent = "Copied!";
          window.setTimeout(() => {
            copyBtn.textContent = "Copy";
          }, 1800);
        } catch {
          copyBtn.textContent = "Failed";
        }
      });

      header.appendChild(meta);
      header.appendChild(copyBtn);

      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    }

    const headingAnchors = Array.from(
      container.querySelectorAll<HTMLAnchorElement>("a[data-copy-heading]"),
    );

    const handleAnchorClick = (event: MouseEvent) => {
      const anchor = event.currentTarget as HTMLAnchorElement;
      const id = anchor.getAttribute("data-copy-heading");
      if (!id) return;
      const url = `${window.location.origin}${window.location.pathname}#${id}`;
      navigator.clipboard?.writeText(url).catch(() => {});
    };

    for (const anchor of headingAnchors) {
      anchor.addEventListener("click", handleAnchorClick);
    }

    return () => {
      for (const anchor of headingAnchors) {
        anchor.removeEventListener("click", handleAnchorClick);
      }
    };
  }, [html]);

  // Render Mermaid diagrams dynamically with current theme
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const diagramNodes = Array.from(
      container.querySelectorAll<HTMLDivElement>(".mermaid-diagram[data-mermaid-source]"),
    );
    if (diagramNodes.length === 0) return;

    let cancelled = false;

    async function renderMermaid() {
      const mermaidModule = await import("mermaid");
      const mermaid = mermaidModule.default;

      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: resolvedTheme === "dark" ? "dark" : "neutral",
        fontFamily: "var(--font-sans), system-ui, sans-serif",
      });

      for (let i = 0; i < diagramNodes.length; i += 1) {
        if (cancelled) return;
        const node = diagramNodes[i];
        if (!node) continue;
        const encoded = node.getAttribute("data-mermaid-source");
        if (!encoded) continue;

        try {
          const source = decodeBase64Utf8(encoded);
          const renderId = `mermaid-svg-${i}-${Date.now()}`;
          const { svg } = await mermaid.render(renderId, source);
          if (!cancelled) {
            node.innerHTML = svg;
          }
        } catch {
          // Leave clean source fallback intact if syntax is malformed
        }
      }
    }

    renderMermaid();
    return () => {
      cancelled = true;
    };
  }, [html, resolvedTheme]);

  return (
    <div
      ref={containerRef}
      className="editorial-prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
