export interface NavItem {
  label: string;
  href: string;
}

export interface CategoryTaxonomyEntry {
  name: string;
  subcategories: readonly string[];
}

export const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  "AI Dev Tools":
    "AI coding assistants, agentic editors, model hubs, prompt workflows, and LLM-augmented development.",
  Frameworks:
    "Full-stack, backend, frontend, and styling frameworks for building scalable production applications.",
  Libraries:
    "Composable UI, animation, visualization, and 3D rendering libraries for modern software interfaces.",
  "Open Source":
    "Contributing workflows, open-source software licensing, community governance, and learning resources.",
  Programming:
    "Type systems, compiler ergonomics, language design patterns, concurrency, and maintainable software.",
  Tools:
    "Code editors, IDEs, version-control platforms, terminals, and shells for daily engineering workflows.",
  Web: "Browser architecture, rendering strategies, React Server Components, frameworks, and modern web standards.",
};

export const CATEGORY_TAXONOMY: readonly CategoryTaxonomyEntry[] = [
  {
    name: "AI Dev Tools",
    subcategories: [
      "ChatGPT",
      "Claude",
      "Cursor",
      "Gemini",
      "GitHub Copilot",
      "Hugging Face",
    ],
  },
  {
    name: "Frameworks",
    subcategories: [
      "Angular",
      "Bootstrap",
      "Django",
      "Express.js",
      "Fastify",
      "Flask",
      "Laravel",
      "Materialize CSS",
      "NestJS",
      "Next.js",
      "Tailwind CSS",
    ],
  },
  {
    name: "Libraries",
    subcategories: ["D3.js", "Framer Motion", "jQuery", "React", "Three.js"],
  },
  {
    name: "Open Source",
    subcategories: [
      "Community",
      "Contribution",
      "Learning Resources",
      "Licensing",
    ],
  },
  {
    name: "Programming",
    subcategories: [
      "C",
      "C++",
      "Java",
      "JavaScript",
      "PHP",
      "Python",
      "R",
      "Rust",
      "TypeScript",
    ],
  },
  {
    name: "Tools",
    subcategories: [
      "Android Studio",
      "GitHub",
      "GitLab",
      "PowerShell",
      "Sublime Text",
      "Visual Studio Code",
      "Windows Terminal",
    ],
  },
  {
    name: "Web",
    subcategories: ["CSS", "HTML", "JSON", "Markdown", "Sass / SCSS", "XML"],
  },
];

const resolvedSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

export const siteConfig = {
  name: "The Engineer's Log",
  shortName: "EL",
  tagline: "Engineering logs on software development, AI systems, and architecture.",
  description:
    "An independent engineering publication for software developers, AI builders, and systems architects. Deep technical guides written in Markdown—covering software development, TypeScript, AI systems, DevOps, and scalable APIs.",
  url: resolvedSiteUrl.replace(/\/+$/, ""),
  locale: "en-US",
  defaultAuthor: "Sanjay Kumar",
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
