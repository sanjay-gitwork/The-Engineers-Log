import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FolderKanban, Rss } from "lucide-react";
import { getAllArticles, getAllCategories } from "@/lib/markdown/content";
import { buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Categories",
  description:
    "Browse all active engineering categories, topic descriptions, and category-specific RSS feeds.",
  alternates: {
    canonical: "/categories",
  },
};

export default function CategoriesIndexPage() {
  const categories = getAllCategories();
  const articles = getAllArticles();
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: "Categories",
    description:
      "Browse all active engineering categories, subcategories, and category-specific RSS feeds.",
    url: absoluteUrl("/categories"),
    items: categories.map((cat) => ({
      name: cat.name,
      url: absoluteUrl(`/category/${cat.slug}`),
    })),
  });

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <header className="mb-10 border-b border-border pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-accent">Directory</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          Categories
        </h1>
        <p className="mt-3 max-w-2xl text-base text-fg-muted">
          {categories.length} active engineering topics spanning {articles.length} published
          articles.
        </p>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {categories.map((category) => (
          <article
            key={category.slug}
            aria-labelledby={`cat-${category.slug}`}
            className="group flex flex-col justify-between rounded-xl bg-surface p-6 transition-colors hover:bg-surface-hover"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-elevated text-accent">
                  <FolderKanban className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="rounded-md bg-surface-elevated px-2.5 py-1 font-mono text-xs text-fg-muted">
                  {category.count} {category.count === 1 ? "article" : "articles"}
                </span>
              </div>

              <h2 id={`cat-${category.slug}`} className="mt-4 text-lg font-semibold tracking-tight text-fg">
                <Link
                  href={`/category/${category.slug}`}
                  className="inline-flex items-center gap-1 transition-colors group-hover:text-accent"
                >
                  <span>{category.name}</span>
                  <ArrowUpRight
                    className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </Link>
              </h2>

              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-fg-muted">
                {category.description}
              </p>

              {category.subcategories.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {category.subcategories.map((sub) => (
                    <Link
                      key={sub.slug}
                      href={`/category/${category.slug}/${sub.slug}`}
                      className="rounded-md bg-surface-elevated px-2 py-0.5 text-xs font-medium text-fg-muted transition-colors hover:text-accent"
                    >
                      {sub.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs">
              <Link
                href={`/category/${category.slug}`}
                className="font-medium text-accent hover:underline"
              >
                Explore topic →
              </Link>
              <a
                href={`/category/${category.slug}/rss.xml`}
                title={`${category.name} RSS feed`}
                aria-label={`${category.name} RSS feed`}
                className="inline-flex items-center gap-1 text-fg-subtle transition-colors hover:text-fg"
              >
                <Rss className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                RSS
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
