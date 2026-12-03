import { ChevronDown, HelpCircle } from "lucide-react";
import type { ArticleFaqItem } from "@/types/article";

export function ArticleFaq({ items }: { items: ArticleFaqItem[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="faq-heading"
      className="mt-12 rounded-xl bg-surface/60 p-6"
    >
      <div className="flex items-center gap-2">
        <HelpCircle className="h-4 w-4 text-accent" aria-hidden="true" />
        <h2 id="faq-heading" className="text-lg font-semibold tracking-tight text-fg">
          Frequently Asked Questions
        </h2>
      </div>

      <div className="mt-4 divide-y divide-border">
        {items.map((item) => (
          <details key={item.question} className="group py-3.5 first:pt-0 last:pb-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-fg transition-colors hover:text-accent">
              <span>{item.question}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-2.5 text-sm leading-relaxed text-fg-muted">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
