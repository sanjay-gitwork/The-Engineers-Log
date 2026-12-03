"use client";

import * as React from "react";
import { Bookmark } from "lucide-react";
import { isArticleBookmarked, subscribeReaderStorage } from "@/lib/storage/reader-state";

export function BookmarkIndicator({ slug }: { slug: string }) {
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    setSaved(isArticleBookmarked(slug));
    return subscribeReaderStorage(() => {
      setSaved(isArticleBookmarked(slug));
    });
  }, [slug]);

  if (!saved) {
    return null;
  }

  return (
    <span
      title="Saved to bookmarks"
      aria-label="Saved to bookmarks"
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-accent-muted text-accent"
    >
      <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
    </span>
  );
}
