import { getSearchDocuments } from "@/lib/markdown/content";

export const dynamic = "force-static";

export async function GET() {
  const documents = getSearchDocuments();
  return Response.json(documents, {
    headers: {
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
