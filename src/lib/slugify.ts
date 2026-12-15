export function slugify(input: string): string {
  return String(input)
    .toLowerCase()
    .trim()
    .replace(/\+\+/g, "pp")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
