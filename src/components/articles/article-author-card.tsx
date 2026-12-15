import Link from "next/link";
import { siteConfig } from "@/config/site";
import type { AuthorProfile } from "@/types/article";

interface ArticleAuthorCardProps {
  author: string;
  authorSlug: string;
  authorProfile?: AuthorProfile;
}

/**
 * Displays the author bio card at the bottom of an article.
 */
export function ArticleAuthorCard({
  author,
  authorSlug,
  authorProfile,
}: ArticleAuthorCardProps) {
  return (
    <section aria-label="About the author" className="mt-14 rounded-xl bg-surface p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
            Written by
          </p>
          <h2 className="mt-1 text-lg font-semibold text-fg">
            <Link
              href={`/author/${authorSlug}`}
              className="transition-colors hover:text-accent"
            >
              {author}
            </Link>
          </h2>
          {authorProfile?.role && (
            <p className="text-xs font-medium text-accent">{authorProfile.role}</p>
          )}
        </div>
        {authorProfile?.github && (
          <a
            href={authorProfile.github}
            target="_blank"
            rel="noopener noreferrer"
            className="no-print text-xs font-medium text-fg-muted hover:text-fg"
          >
            GitHub →
          </a>
        )}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted">
        {authorProfile?.bio ??
          `Engineering contributor at ${siteConfig.name} publishing technical deep dives on software development, AI systems, and developer tooling.`}
      </p>
    </section>
  );
}
