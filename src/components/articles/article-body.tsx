"use client";

import * as React from "react";
import { useTheme } from "next-themes";

function decodeBase64Utf8(base64: string): string {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Renders processed article HTML with delegated code-copy / heading-copy actions
 * and theme-aware Mermaid diagram hydration.
 */
export function ArticleBody({ html }: { html: string }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();

  // Delegated click handler for code-block copy buttons and heading anchor copy
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleClick = async (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const copyBtn = target.closest<HTMLButtonElement>(".code-copy-btn");
      if (copyBtn) {
        const wrapper = copyBtn.closest(".code-block-wrapper");
        const pre = wrapper?.querySelector<HTMLPreElement>("pre");
        const rawCode = pre?.querySelector("code")?.textContent ?? pre?.textContent ?? "";
        try {
          await navigator.clipboard.writeText(rawCode);
          copyBtn.textContent = "Copied!";
          window.setTimeout(() => {
            copyBtn.textContent = "Copy";
          }, 1800);
        } catch {
          copyBtn.textContent = "Failed";
          window.setTimeout(() => {
            copyBtn.textContent = "Copy";
          }, 1800);
        }
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>("a[data-copy-heading]");
      if (anchor) {
        const id = anchor.getAttribute("data-copy-heading");
        if (!id) return;
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        navigator.clipboard?.writeText(url).catch(() => {});
      }
    };

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, []);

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
          if (!cancelled && !node.querySelector(".mermaid-error-note")) {
            const notice = document.createElement("p");
            notice.className = "mermaid-error-note mb-2 text-xs text-fg-subtle";
            notice.textContent = "Diagram preview unavailable; showing source.";
            node.prepend(notice);
          }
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
