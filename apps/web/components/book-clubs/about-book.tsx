import { Section } from "@/components/ui/page-header";
import { sanitizeDescription } from "@readers-choice/core/sanitize-description";

/** What the next meeting's book is about; the "Up next" card has the rest. */
export function AboutBook({ description }: { description: string }) {
  return (
    <Section title="About the book">
      <div
        className="bg-card border-border rounded-2xl border p-4 text-sm leading-relaxed shadow-xs sm:p-5"
        dangerouslySetInnerHTML={{ __html: sanitizeDescription(description) }}
      />
    </Section>
  );
}
