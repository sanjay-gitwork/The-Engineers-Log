import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-hover": "var(--surface-hover)",
        "surface-elevated": "var(--surface-elevated)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        fg: "var(--fg)",
        "fg-muted": "var(--fg-muted)",
        "fg-subtle": "var(--fg-subtle)",
        accent: "var(--accent)",
        "accent-fg": "var(--accent-fg)",
        "accent-muted": "var(--accent-muted)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1.125rem" }],
        sm: ["0.875rem", { lineHeight: "1.3rem" }],
        base: ["0.9375rem", { lineHeight: "1.5rem" }],
        lg: ["1.03125rem", { lineHeight: "1.55rem" }],
        xl: ["1.15rem", { lineHeight: "1.65rem" }],
        "2xl": ["1.35rem", { lineHeight: "1.85rem" }],
        "3xl": ["1.675rem", { lineHeight: "2.05rem" }],
        "4xl": ["2rem", { lineHeight: "2.3rem" }],
        "5xl": ["2.625rem", { lineHeight: "1" }],
        "6xl": ["3.25rem", { lineHeight: "1" }],
      },
      maxWidth: {
        prose: "72ch",
      },
      typography: {
        DEFAULT: {
          css: {
            maxWidth: "72ch",
          },
        },
      },
    },
  },
  plugins: [typography],
};

export default config;
