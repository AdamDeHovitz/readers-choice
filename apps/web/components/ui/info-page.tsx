import type { ReactNode } from "react";
import Link from "next/link";
import { CONTACT_EMAIL } from "@readers-choice/core/contact";

/** The address people write to, on every public page that gives one. */
export function ContactLink() {
  return (
    <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}

/** A public page of plain text, like the privacy policy. */
export function InfoPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <main className="pt-safe pb-safe mx-auto max-w-2xl px-6 py-12">
      <Link href="/" className="text-primary text-sm font-bold">
        Readers&apos; Choice
      </Link>
      <h1 className="font-display text-foreground mt-3 text-4xl">{title}</h1>
      {updated && (
        <p className="text-muted-foreground mt-2 text-sm">Updated {updated}</p>
      )}
      <div className="text-foreground [&_h2]:font-display mt-8 space-y-8 [&_h2]:text-2xl [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </main>
  );
}
