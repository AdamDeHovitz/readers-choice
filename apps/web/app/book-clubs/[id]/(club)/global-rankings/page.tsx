import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPageData } from "@/app/_operations/page-data";
import { pickYear } from "@readers-choice/contract/schemas";
import { parseYear } from "@/lib/parse-year";
import { listRepeatNominations } from "@/server/operations/books";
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
  const onRefused = () => redirect(`/book-clubs/${id}`);
  const [ranking, { books: repeats }] = await Promise.all([
    loadPageData(
      getClubRanking,
      { bookClubId: id, year: parseYear(yearParam, pickYear) },
      { onRefused }
    ),
    loadPageData(listRepeatNominations, { bookClubId: id }, { onRefused }),
  ]);

  return (
    <>
      <RankingsHeader
        bookClubId={id}
        view="club"
        years={ranking.years}
        year={ranking.year}
        description="Everyone's rankings combined."
      />
      <GlobalRankingsList bookClubId={id} ranking={ranking} repeats={repeats} />
    </>
  );
}
