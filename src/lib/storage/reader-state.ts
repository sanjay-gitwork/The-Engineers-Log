export interface StoredArticleMeta {
  slug: string;
  title: string;
  description: string;
  category: string;
  categorySlug: string;
  date: string;
  readingTimeText: string;
  author: string;
  savedAt?: number;
  viewedAt?: number;
}

export interface ReadingProgressEntry {
  scrollY: number;
  percent: number;
  updatedAt: number;
}

const BOOKMARKS_KEY = "engineers-log:bookmarks:v1";
const RECENTLY_VIEWED_KEY = "engineers-log:recent:v1";
const READING_PROGRESS_KEY = "engineers-log:progress:v1";
const MAX_PROGRESS_ENTRIES = 30;
const STORAGE_EVENT = "engineers-log-storage-updated";

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }));
  } catch {
    // Ignore quota or storage disabled errors
  }
}

export function getBookmarkedArticles(): StoredArticleMeta[] {
  return safeRead<StoredArticleMeta[]>(BOOKMARKS_KEY, []);
}

export function isArticleBookmarked(slug: string): boolean {
  return getBookmarkedArticles().some((item) => item.slug === slug);
}

export function toggleArticleBookmark(article: StoredArticleMeta): boolean {
  const current = getBookmarkedArticles();
  const exists = current.some((item) => item.slug === article.slug);
  const next = exists
    ? current.filter((item) => item.slug !== article.slug)
    : [{ ...article, savedAt: Date.now() }, ...current];

  safeWrite(BOOKMARKS_KEY, next);
  return !exists;
}

export function removeBookmark(slug: string): void {
  const current = getBookmarkedArticles();
  safeWrite(
    BOOKMARKS_KEY,
    current.filter((item) => item.slug !== slug),
  );
}

export function getRecentlyViewedArticles(): StoredArticleMeta[] {
  return safeRead<StoredArticleMeta[]>(RECENTLY_VIEWED_KEY, []);
}

export function recordArticleView(article: StoredArticleMeta): void {
  const current = getRecentlyViewedArticles().filter((item) => item.slug !== article.slug);
  const next = [{ ...article, viewedAt: Date.now() }, ...current].slice(0, 12);
  safeWrite(RECENTLY_VIEWED_KEY, next);
}

export function getReadingProgress(slug: string): ReadingProgressEntry | null {
  const map = safeRead<Record<string, ReadingProgressEntry>>(READING_PROGRESS_KEY, {});
  return map[slug] ?? null;
}

export function saveReadingProgress(slug: string, scrollY: number, percent: number): void {
  const map = safeRead<Record<string, ReadingProgressEntry>>(READING_PROGRESS_KEY, {});
  map[slug] = {
    scrollY: Math.round(scrollY),
    percent: Math.min(100, Math.max(0, Math.round(percent))),
    updatedAt: Date.now(),
  };

  const entries = Object.entries(map)
    .sort(([, a], [, b]) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_PROGRESS_ENTRIES);

  safeWrite(READING_PROGRESS_KEY, Object.fromEntries(entries));
}

export function clearReadingProgress(slug: string): void {
  const map = safeRead<Record<string, ReadingProgressEntry>>(READING_PROGRESS_KEY, {});
  if (!(slug in map)) return;
  delete map[slug];
  safeWrite(READING_PROGRESS_KEY, map);
}

export function subscribeReaderStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const onStorage = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_EVENT, onStorage);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_EVENT, onStorage);
  };
}
