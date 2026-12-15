import type { ReadingTimeResult } from "@/types/article";

const PROSE_WORDS_PER_MINUTE = 220;
const CODE_WORDS_PER_MINUTE = 100;

export function calculateReadingTime(
  markdownContent: string,
  override?: string | number,
): ReadingTimeResult {
  const codeMatches = markdownContent.match(/```[\s\S]*?```/g) ?? [];
  const codeText = codeMatches
    .map((block) => block.replace(/```[^\n]*\n?/, "").replace(/```$/, ""))
    .join(" ");

  const proseText = markdownContent
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$[^$\n]+\$/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/`[^`]+`/g, " word ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_~|-]/g, " ")
    .trim();

  const proseWords = proseText ? proseText.split(/\s+/).filter(Boolean).length : 0;
  const codeWords = codeText ? codeText.split(/\s+/).filter(Boolean).length : 0;
  const totalWords = proseWords + codeWords;

  if (override !== undefined && override !== "auto") {
    const parsedMinutes =
      typeof override === "number" ? override : Number.parseInt(String(override), 10);
    if (!Number.isNaN(parsedMinutes) && parsedMinutes > 0) {
      return {
        minutes: parsedMinutes,
        text: `${parsedMinutes} min read`,
        words: totalWords,
      };
    }
  }

  const rawMinutes =
    proseWords / PROSE_WORDS_PER_MINUTE + codeWords / CODE_WORDS_PER_MINUTE;
  const minutes = Math.max(1, Math.ceil(rawMinutes));

  return {
    minutes,
    text: `${minutes} min read`,
    words: totalWords,
  };
}
