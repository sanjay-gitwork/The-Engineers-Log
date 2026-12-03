import type { SearchDocument } from "@/types/article";

export interface SearchHit {
  doc: SearchDocument;
  score: number;
  snippet: string;
}

function buildSnippet(doc: SearchDocument, terms: string[]): string {
  const body = doc.content;
  const lowerBody = body.toLowerCase();

  for (const term of terms) {
    const idx = lowerBody.indexOf(term);
    if (idx !== -1) {
      const start = Math.max(0, idx - 60);
      const end = Math.min(body.length, idx + 120);
      const prefix = start > 0 ? "…" : "";
      const suffix = end < body.length ? "…" : "";
      return `${prefix}${body.slice(start, end).trim()}${suffix}`;
    }
  }

  return doc.description;
}

export function searchArticles(documents: SearchDocument[], rawQuery: string): SearchHit[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return documents.slice(0, 8).map((doc) => ({
      doc,
      score: 1,
      snippet: doc.description,
    }));
  }

  const terms = query.split(/\s+/).filter(Boolean);
  const hits: SearchHit[] = [];

  for (const doc of documents) {
    const titleLower = doc.title.toLowerCase();
    const descLower = doc.description.toLowerCase();
    const categoryLower = doc.category.toLowerCase();
    const subcategoryLower = (doc.subcategory ?? "").toLowerCase();
    const tagsLower = doc.tags.map((t) => t.toLowerCase());
    const contentLower = doc.content.toLowerCase();

    let score = 0;
    let matchedAllTerms = true;

    for (const term of terms) {
      let termMatched = false;

      if (titleLower.includes(term)) {
        score += titleLower === term ? 30 : titleLower.startsWith(term) ? 20 : 14;
        termMatched = true;
      }
      if (categoryLower.includes(term) || subcategoryLower.includes(term)) {
        score += 10;
        termMatched = true;
      }
      if (tagsLower.some((tag) => tag.includes(term))) {
        score += 10;
        termMatched = true;
      }
      if (descLower.includes(term)) {
        score += 7;
        termMatched = true;
      }
      if (contentLower.includes(term)) {
        score += 3;
        termMatched = true;
      }

      if (!termMatched) {
        matchedAllTerms = false;
        break;
      }
    }

    if (matchedAllTerms && score > 0) {
      hits.push({
        doc,
        score,
        snippet: buildSnippet(doc, terms),
      });
    }
  }

  return hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.doc.date).getTime() - new Date(a.doc.date).getTime();
  });
}

export function splitHighlightParts(
  text: string,
  query: string,
): Array<{ text: string; highlighted: boolean }> {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (terms.length === 0) {
    return [{ text, highlighted: false }];
  }

  const splitRegex = new RegExp(`(${terms.join("|")})`, "gi");
  const matchRegex = new RegExp(`^(?:${terms.join("|")})$`, "i");
  const parts = text.split(splitRegex);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      highlighted: matchRegex.test(part),
    }));
}
