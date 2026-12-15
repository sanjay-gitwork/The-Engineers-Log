import Link from "next/link";
import { Rss, Terminal } from "lucide-react";
import { siteConfig } from "@/config/site";
import type { CategoryMeta } from "@/types/article";

export function Footer({ categories }: { categories: CategoryMeta[] }) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 border-t border-border bg-surface/50">
      <div className="mx-auto max-w-screen-2xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5 text-fg">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-accent">
                <Terminal className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight">{siteConfig.name}</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-fg-muted">
              An independent developer publication sharing clear guides on software engineering, CLI
              tools, and open source.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-fg-muted">
              <a
                href="/rss.xml"
                className="inline-flex items-center gap-1.5 hover:text-fg transition-colors"
              >
                <Rss className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                RSS Feed
              </a>
              <a href="/sitemap.xml" className="hover:text-fg transition-colors">
                Sitemap
              </a>
              {siteConfig.social.github && (
                <a
                  href={siteConfig.social.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-fg transition-colors"
                >
                  GitHub
                </a>
              )}
              {siteConfig.social.twitter && (
                <a
                  href={siteConfig.social.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-fg transition-colors"
                >
                  X / Twitter
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
                Publication
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-fg-muted">
                <li>
                  <Link href="/" className="hover:text-fg transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/categories" className="hover:text-fg transition-colors">
                    Categories
                  </Link>
                </li>
                <li>
                  <Link href="/bookmarks" className="hover:text-fg transition-colors">
                    Bookmarks
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-fg transition-colors">
                    About
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
                Topics
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-fg-muted">
                {categories.slice(0, 6).map((category) => (
                  <li key={category.slug}>
                    <Link
                      href={`/category/${category.slug}`}
                      className="hover:text-fg transition-colors"
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
                Syndication
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-fg-muted">
                <li>
                  <a href="/rss.xml" className="hover:text-fg transition-colors">
                    RSS 2.0
                  </a>
                </li>
                <li>
                  <a href="/atom.xml" className="hover:text-fg transition-colors">
                    Atom 1.0
                  </a>
                </li>
                <li>
                  <a href="/feed.json" className="hover:text-fg transition-colors">
                    JSON Feed
                  </a>
                </li>
                <li>
                  <a href="/sitemap.xml" className="hover:text-fg transition-colors">
                    XML Sitemap
                  </a>
                </li>
                <li>
                  <a href="/robots.txt" className="hover:text-fg transition-colors">
                    Robots Policy
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 text-xs text-fg-subtle sm:flex-row sm:items-center">
          <p>
            © {year} {siteConfig.name} · {siteConfig.defaultAuthor}. Built with Next.js and
            Markdown.
          </p>
          <p>Zero noise. Practical engineering notes. Learn by building. Share what works.</p>
        </div>
      </div>
    </footer>
  );
}
