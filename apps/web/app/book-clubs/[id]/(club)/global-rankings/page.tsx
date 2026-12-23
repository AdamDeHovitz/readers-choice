import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPageData } from "@/app/_operations/page-data";
import { pickYear } from "@readers-choice/contract/schemas";
import { parseYear } from "@/lib/parse-year";
import { getClubRanking } from "@/server/operations/rankings";
import { GlobalRankingsList } from "@/components/rankings/global-rankings-list";
import { RankingsHeader } from "@/components/rankings/rankings-header";

export const metadata: Metadata = { title: "Club ranking" };

export default async function GlobalRankingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const [{ id }, { year: yearParam }] = await Promise.all([
    params,
    searchParams,
  ]);
  const ranking = await loadPageData(
    getClubRanking,
    { bookClubId: id, year: parseYear(yearParam, pickYear) },
    { onRefused: () => redirect(`/book-clubs/${id}`) }
  );

  return (
    <>
      <RankingsHeader
        bookClubId={id}
        view="club"
        years={ranking.years}
        year={ranking.year}
        description="Everyone's rankings combined. Tap a book to see how each member ranked it."
      />
      <GlobalRankingsList bookClubId={id} ranking={ranking} />
    </>
  );
}
