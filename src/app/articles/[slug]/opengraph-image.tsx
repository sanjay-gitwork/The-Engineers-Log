import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";
import { getAllArticles } from "@/lib/markdown/content";

export const alt = "Article Open Graph Card";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getAllArticles().find((item) => item.slug === slug);

  const title = article?.title ?? siteConfig.name;
  const category = article?.category ?? "Engineering";
  const author = article?.author ?? siteConfig.defaultAuthor;
  const readingTime = article?.readingTime.text ?? "5 min read";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#09090b",
          backgroundImage:
            "radial-gradient(circle at 88% 14%, rgba(59,130,246,0.22), transparent 45%), radial-gradient(circle at 12% 88%, rgba(37,99,235,0.14), transparent 40%)",
          color: "#fafafa",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                border: "1px solid #27272a",
                backgroundColor: "#18181b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#60a5fa",
                fontSize: "20px",
                fontWeight: 700,
              }}
            >
              &gt;_
            </div>
            <span style={{ fontSize: "24px", fontWeight: 600, color: "#e4e4e7" }}>
              {siteConfig.name}
            </span>
          </div>

          <div
            style={{
              padding: "8px 18px",
              borderRadius: "9999px",
              border: "1px solid rgba(96,165,250,0.45)",
              backgroundColor: "rgba(96,165,250,0.14)",
              color: "#93c5fd",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            {category}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1000px" }}>
          <div
            style={{
              fontSize: title.length > 56 ? "52px" : "60px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: "#fafafa",
            }}
          >
            {title}
          </div>
          <div
            style={{
              width: "96px",
              height: "5px",
              borderRadius: "9999px",
              backgroundColor: "#3b82f6",
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #27272a",
            paddingTop: "28px",
            fontSize: "22px",
            color: "#a1a1aa",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ color: "#fafafa", fontWeight: 600 }}>{author}</span>
            <span>·</span>
            <span>{readingTime}</span>
          </div>
          <span style={{ fontSize: "19px", color: "#71717a" }}>
            {siteConfig.url.replace(/^https?:\/\//, "")}
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
