import { siteConfig } from "@/config/site";
import {
  getAllArticles,
  getAllCategories,
  getAllTags,
} from "@/lib/markdown/content";
import { buildCollectionPageJsonLd } from "@/lib/seo/structured-data";
import { absoluteUrl } from "@/lib/utils";
import { HomeFeed } from "@/components/home/home-feed";

export default function HomePage() {
  const allArticles = getAllArticles();
  const categories = getAllCategories();
  const allTags = getAllTags();

  const homeCollectionJsonLd = buildCollectionPageJsonLd({
    name: siteConfig.name,
    description: siteConfig.description,
    url: absoluteUrl("/"),
    items: allArticles.slice(0, 20).map((article) => ({
      name: article.title,
      url: absoluteUrl(`/articles/${article.slug}`),
    })),
  });

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeCollectionJsonLd) }}
      />
      <HomeFeed articles={allArticles} categories={categories} tags={allTags} />
    </div>
  );
}
