import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Section } from "@/components/ui/page-header";
import { averageRankLabel } from "@readers-choice/core/book-history";
import type { BookReader } from "@readers-choice/contract/schemas";

/** Where each member put a book in their ranking of a year's books. */
export function BookReaders({
  bookClubId,
  year,
  readers,
}: {
  bookClubId: string;
  year: number;
  readers: BookReader[];
}) {
  return (
    <Section
      title={`${year} rankings`}
      description={averageRankLabel(readers)}
      actions={
        <Link
          href={`/book-clubs/${bookClubId}/global-rankings?year=${year}`}
          className="text-primary -my-2 shrink-0 py-2 text-sm font-bold"
        >
          Club ranking
        </Link>
      }
    >
      <ol className="bg-card border-border divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {readers.map((reader) => (
          <li key={reader.userId} className="flex items-center gap-3 p-3">
            <Avatar className="size-10">
              <AvatarImage src={reader.avatarUrl ?? undefined} alt="" />
              <AvatarFallback className="bg-sage-200 text-dark-900 font-medium">
                {reader.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <p className="text-foreground min-w-0 flex-1 truncate font-bold">
              {reader.name}
            </p>
            <span className="font-inria text-lg font-bold">#{reader.rank}</span>
          </li>
        ))}
      </ol>
    </Section>
  );
}
