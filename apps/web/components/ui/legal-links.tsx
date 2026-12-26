import Link from "next/link";

const LINKS = [
  { href: "/rules", label: "Community rules" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/support", label: "Help" },
];

/** Links to the public pages, under the home and login pages. */
export function LegalLinks() {
  return (
    <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="text-muted-foreground underline"
        >
          {label}
        </Link>
      ))}
    </p>
  );
}
