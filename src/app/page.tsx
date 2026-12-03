import { siteConfig } from "@/config/site";
import {
  getAllArticles,
  getAllCategories,
  getAllTags,
  getSearchDocuments,
} from "@/lib/markdown/content";
import { HomeFeed } from "@/components/home/home-feed";

export default function HomePage() {
  const allArticles = getAllArticles();
  const searchDocuments = getSearchDocuments();
  const categories = getAllCategories();
  const allTags = getAllTags();

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <HomeFeed
        siteName={siteConfig.name}
        articles={allArticles}
        documents={searchDocuments}
        categories={categories}
        tags={allTags}
      />
    </div>
  );
}
