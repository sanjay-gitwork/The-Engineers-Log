"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface ArticleCoverProps {
  src?: string;
  alt: string;
  category: string;
  title: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
  aspectClassName?: string;
}

export function ArticleCover({
  src,
  alt,
  category,
  title,
  priority = false,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
  className,
  aspectClassName = "aspect-[16/9]",
}: ArticleCoverProps) {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border border-border bg-surface",
          aspectClassName,
          className,
        )}
        role="img"
        aria-label={alt}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,var(--accent-muted),transparent_65%)]" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="relative flex h-full flex-col justify-between p-6">
          <span className="inline-flex w-fit items-center rounded-md border border-border bg-surface-elevated px-2.5 py-1 font-mono text-xs font-medium text-fg-muted">
            {category}
          </span>
          <p className="line-clamp-2 max-w-md text-base font-semibold tracking-tight text-fg">
            {title}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-surface",
        aspectClassName,
        className,
      )}
    >
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        onError={() => setFailed(true)}
        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}
