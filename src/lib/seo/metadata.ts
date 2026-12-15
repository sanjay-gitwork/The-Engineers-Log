import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { absoluteUrl } from "@/lib/utils";

interface BuildPageMetadataInput {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}

/**
 * Builds consistent route Metadata including canonical URL, Open Graph, Twitter cards, and robots policy.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  noindex = false,
}: BuildPageMetadataInput): Metadata {
  const fullTitle = `${title} | ${siteConfig.name}`;
  const url = absoluteUrl(path);

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      type: "website",
      locale: siteConfig.locale,
      url,
      siteName: siteConfig.name,
      title: fullTitle,
      description,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: fullTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/opengraph-image"],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
