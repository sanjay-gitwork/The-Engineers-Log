export interface AuthorProfile {
  id: string;
  name: string;
  role: string;
  bio: string;
  avatar?: string;
  twitter?: string;
  github?: string;
  website?: string;
}

export interface ArticleSeries {
  name: string;
  part: number;
}

export interface ArticleFaqItem {
  question: string;
  answer: string;
}

export interface ArticleFrontmatter {
  title: string;
  description: string;
  date: string;
  updated?: string;
  author: string;
  category: string;
  subcategory?: string;
  tags: string[];
  cover?: string;
  coverAlt?: string;
  featured: boolean;
  readingTime: string | number;
  slug?: string;
  canonicalUrl?: string;
  series?: ArticleSeries;
  faq?: ArticleFaqItem[];
}

export interface HeadingItem {
  id: string;
  text: string;
  level: 2 | 3 | 4;
}

export interface ReadingTimeResult {
  minutes: number;
  text: string;
  words: number;
}

export interface ArticleSummary {
  slug: string;
  fileName: string;
  title: string;
  description: string;
  date: string;
  updated?: string;
  author: string;
  authorSlug: string;
  authorProfile?: AuthorProfile;
  category: string;
  categorySlug: string;
  subcategory?: string;
  subcategorySlug?: string;
  tags: string[];
  tagSlugs: Array<{ name: string; slug: string }>;
  cover?: string;
  coverAlt: string;
  featured: boolean;
  readingTime: ReadingTimeResult;
  canonicalUrl?: string;
  series?: ArticleSeries;
  faq?: ArticleFaqItem[];
}

export interface Article extends ArticleSummary {
  rawContent: string;
  html: string;
  headings: HeadingItem[];
  plainText: string;
}

export interface SubcategoryMeta {
  name: string;
  slug: string;
  count: number;
}

export interface CategoryMeta {
  name: string;
  slug: string;
  description: string;
  count: number;
  subcategories: SubcategoryMeta[];
}

export interface TagMeta {
  name: string;
  slug: string;
  count: number;
}

export interface SearchDocument {
  slug: string;
  title: string;
  description: string;
  category: string;
  categorySlug: string;
  subcategory?: string;
  subcategorySlug?: string;
  tags: string[];
  date: string;
  readingTimeText: string;
  author: string;
  content: string;
}
