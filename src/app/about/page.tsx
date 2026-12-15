import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Code2, FileText, Layers, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getAllArticles, getAllAuthors, getAllCategories } from "@/lib/markdown/content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "About",
  description: `Learn about ${siteConfig.name}, our Markdown-first publishing workflow, editorial standards, and engineering contributors.`,
  path: "/about",
});

export default function AboutPage() {
  const authors = getAllAuthors();
  const articles = getAllArticles();
  const categories = getAllCategories();

  return (
    <div className="mx-auto max-w-4xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:px-8">
      <header className="border-b border-border pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-accent">Publication</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          About {siteConfig.name}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-fg-muted">
          {siteConfig.description}
        </p>
      </header>

      <section className="grid gap-4 py-10 sm:grid-cols-3 border-b border-border">
        <div className="rounded-xl bg-surface p-5">
          <p className="font-mono text-2xl font-bold text-fg">{articles.length}</p>
          <p className="mt-1 text-xs text-fg-muted">Published Markdown essays</p>
        </div>
        <div className="rounded-xl bg-surface p-5">
          <p className="font-mono text-2xl font-bold text-fg">{categories.length}</p>
          <p className="mt-1 text-xs text-fg-muted">Active engineering categories</p>
        </div>
        <div className="rounded-xl bg-surface p-5">
          <p className="font-mono text-2xl font-bold text-fg">0 DB</p>
          <p className="mt-1 text-xs text-fg-muted">Git & Markdown source of truth</p>
        </div>
      </section>

      <section className="py-10 border-b border-border space-y-6">
        <h2 className="text-2xl font-semibold tracking-tight text-fg">
          Built on a Markdown-First Architecture
        </h2>
        <p className="text-base leading-relaxed text-fg-muted">
          Every article on {siteConfig.name} lives as a portable <code>.md</code> file with YAML
          frontmatter inside <code>content/articles/</code>. No CMS lock-in, no runtime database
          bottlenecks, and full version control through Git pull requests.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-surface p-5">
            <FileText className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-fg">Strict Frontmatter Validation</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              Zod schemas validate titles, dates, categories, tags, and duplicate slugs at build
              time so malformed content never reaches production.
            </p>
          </div>
          <div className="rounded-xl bg-surface p-5">
            <Code2 className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-fg">Shiki, KaTeX & Mermaid</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              Code blocks are syntax-highlighted statically with dual light/dark themes, alongside
              GFM tables, footnotes, mathematical equations, and diagrams.
            </p>
          </div>
          <div className="rounded-xl bg-surface p-5">
            <Layers className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-fg">Static Performance</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              Server Components render articles ahead of time with minimal client JavaScript,
              responsive WebP imagery, and instant full-text search.
            </p>
          </div>
          <div className="rounded-xl bg-surface p-5">
            <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-fg">Technical SEO & Syndication</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
              Structured JSON-LD metadata, canonical URLs, RSS 2.0 feeds, and automated XML
              sitemaps ensure every essay is discoverable.
            </p>
          </div>
        </div>
      </section>

      {authors.length > 0 && (
        <section className="py-10 border-b border-border">
          <h2 className="text-2xl font-semibold tracking-tight text-fg">Contributors</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {authors.map((author) => (
              <Link
                key={author.id}
                href={`/author/${author.id}`}
                className="group rounded-xl bg-surface p-5 transition-colors hover:bg-surface-hover"
              >
                <h3 className="font-semibold text-fg transition-colors group-hover:text-accent">
                  {author.name}
                </h3>
                <p className="text-xs font-medium text-accent">{author.role}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-fg-muted">{author.bio}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90"
        >
          Browse Articles
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <a
          href="/rss.xml"
          className="inline-flex items-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-fg transition-colors hover:border-border-strong"
        >
          Subscribe via RSS
        </a>
      </div>
    </div>
  );
}
