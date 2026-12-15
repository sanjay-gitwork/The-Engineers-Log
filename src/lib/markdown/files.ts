import fs from "node:fs";
import path from "node:path";

/**
 * Recursively collects all Markdown (.md) file paths under `rootDir`,
 * returning POSIX-normalized paths relative to `rootDir` in sorted order.
 */
export function collectMarkdownFiles(rootDir: string): string[] {
  if (!fs.existsSync(rootDir)) {
    return [];
  }

  const results: string[] = [];

  const walk = (currentDir: string, relBase: string) => {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const nextRel = relBase ? `${relBase}/${entry.name}` : entry.name;
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath, nextRel);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        results.push(nextRel);
      }
    }
  };

  walk(rootDir, "");
  return results.sort();
}

export interface TaxonomyEntryLike {
  name: string;
  subcategories: readonly string[];
}

/**
 * Infers canonical category and subcategory names from a relative article path
 * such as `frameworks/angular/getting-started.md`.
 */
export function inferTaxonomyFromRelativePath(
  relativePath: string,
  taxonomy: readonly TaxonomyEntryLike[],
  slugifyFn: (input: string) => string,
): {
  category?: string;
  subcategory?: string;
} {
  const segments = relativePath.split("/").filter(Boolean);
  if (segments.length < 2) {
    return {};
  }

  const categorySegment = segments[0];
  const matchedCategory = taxonomy.find((entry) => slugifyFn(entry.name) === categorySegment);
  if (!matchedCategory) {
    return {};
  }

  if (segments.length < 3) {
    return { category: matchedCategory.name };
  }

  const subcategorySegment = segments[1];
  const matchedSubcategory = matchedCategory.subcategories.find(
    (sub) => slugifyFn(sub) === subcategorySegment,
  );

  return {
    category: matchedCategory.name,
    ...(matchedSubcategory ? { subcategory: matchedSubcategory } : {}),
  };
}
