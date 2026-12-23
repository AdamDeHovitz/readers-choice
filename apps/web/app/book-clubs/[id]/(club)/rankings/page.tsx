import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TrophyIcon } from "lucide-react";
import { loadPageData } from "@/app/_operations/page-data";
import { pickYear } from "@readers-choice/contract/schemas";
import { parseYear } from "@/lib/parse-year";
import { getMyRanking } from "@/server/operations/rankings";
import { RankingsContainer } from "@/components/rankings/rankings-container";
import { RankingsHeader } from "@/components/rankings/rankings-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "My ranking" };

export default async function RankingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const [{ id: bookClubId }, { year: yearParam }] = await Promise.all([
    params,
    searchParams,
  ]);
  const { year, years, books } = await loadPageData(
    getMyRanking,
    { bookClubId, year: parseYear(yearParam, pickYear) },
    { onRefused: () => redirect(`/book-clubs/${bookClubId}`) }
  );

  return (
    <>
      <RankingsHeader
        bookClubId={bookClubId}
        view="mine"
        years={years}
        year={year ?? new Date().getFullYear()}
        description={
          year === null
            ? "Rank the books your club has read."
            : `Drag to rank the books from ${year}. Mark any you didn't read.`
        }
      />
      {year === null ? (
        <EmptyState
          icon={<TrophyIcon />}
          title="No books to rank yet"
          description="Books show up here once your club finalizes its first meeting."
        />
      ) : (
        <RankingsContainer bookClubId={bookClubId} year={year} books={books} />
      )}
    </>
  );
}
