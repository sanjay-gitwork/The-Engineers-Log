export interface NavItem {
  label: string;
  href: string;
}

export const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  Web: "Browser architecture, rendering strategies, React Server Components, frameworks, and modern web standards.",
  AI: "Applied LLM systems, retrieval pipelines, evaluation harnesses, inference optimization, and production AI.",
  Programming:
    "Type systems, compiler ergonomics, language design patterns, concurrency, and maintainable software.",
  Cloud:
    "Containers, edge caching, reproducible builds, CI/CD pipelines, Kubernetes, and cloud infrastructure.",
  Security:
    "Application security, zero-trust architecture, supply-chain hardening, authentication, and threat modeling.",
  Engineering:
    "Distributed systems, API contracts, database scaling, architectural decisions, and resilient backends.",
  OpenSource:
    "Maintainer workflows, governance, semantic versioning, release automation, and community ecosystems.",
  Tooling:
    "Git workflows, terminal productivity, build tooling, testing infrastructure, and developer experience.",
  Data:
    "Query engines, database indexing, streaming pipelines, analytical warehousing, and storage formats.",
  Systems:
    "Operating system internals, memory management, filesystems, scheduling, and compiler engineering.",
};

export const siteConfig = {
  name: "The Engineer's Log",
  shortName: "EL",
  tagline: "Engineering logs on software development, AI systems, and architecture.",
  description:
    "An independent engineering publication for software developers, AI builders, and systems architects. Deep technical guides written in Markdown—covering software development, TypeScript, AI systems, DevOps, and scalable APIs.",
  url: process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "http://localhost:3000",
  locale: "en-US",
  defaultAuthor: "Sanjay Kumar",
  featuredCount: 3,
  navigation: [
    { label: "Home", href: "/" },
    { label: "Categories", href: "/categories" },
    { label: "Bookmarks", href: "/bookmarks" },
  ] satisfies NavItem[],
  social: {
    github: process.env.NEXT_PUBLIC_GITHUB_URL?.replace(/\/+$/, "") || "",
    twitter: process.env.NEXT_PUBLIC_TWITTER_URL?.replace(/\/+$/, "") || "",
    rss: "/rss.xml",
  },
  analytics: {
    plausibleDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN || "",
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "",
  },
} as const;
