import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { GiftIcon, PresentationIcon } from "lucide-react";
import {
  defaultYearReviewYear,
  yearReviewBlocker,
} from "@readers-choice/core/year-review/season";
import { loadPageData } from "@/app/_operations/page-data";
import { getYearReview } from "@/server/operations/year-review";
import { RankingsHeader } from "@/components/rankings/rankings-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/page-header";
import { AwardCard } from "@/components/year-review/award-card";
import { isPresented } from "@/components/year-review/present/steps";
import { PublishBar } from "@/components/year-review/publish-bar";
import { YearHero } from "@/components/year-review/year-hero";

export const metadata: Metadata = { title: "Year in review" };

export default async function YearReviewPage({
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
  const requested = Number(yearParam);
  const year =
    Number.isInteger(requested) && requested >= 2000 && requested <= 2200
      ? requested
      : defaultYearReviewYear();

  // This year opens in November; future years never. Fall back to the
  // default year, which is always open.
  if (yearReviewBlocker(year))
    redirect(`/book-clubs/${bookClubId}/year-review`);

  // Non-members land on the club page, which offers to join.
  const review = await loadPageData(
    getYearReview,
    { bookClubId, year },
    { onRefused: () => redirect(`/book-clubs/${bookClubId}`) }
  );

  // The Year in Numbers leads, in the hero; then members, then books.
  const numbers = review.awards.find((a) => a.kind === "club");
  const rest = review.awards.filter((a) => a.kind !== "club");
  const ready = rest.filter((a) => a.outcome.status === "ready");
  const waiting = rest.filter((a) => a.outcome.status !== "ready");
  const sections = [
    {
      title: "Members",
      description: "Who nominated, voted and showed up.",
      awards: ready.filter((a) => a.kind === "member"),
    },
    {
      title: "Books",
      description: "What we read, and how the votes went.",
      awards: ready.filter((a) => a.kind === "book"),
    },
  ].filter((section) => section.awards.length > 0);
  const card = (award: (typeof review.awards)[number]) => (
    <AwardCard
      key={award.key}
      award={award}
      bookClubId={bookClubId}
      year={review.year}
      canEdit={review.canEdit}
    />
  );

  return (
    <>
      <RankingsHeader
        bookClubId={bookClubId}
        view="review"
        years={review.years}
        year={review.year}
        description={
          review.canEdit
            ? "Awards worked out from the year's votes and rankings. Hide or edit any of them, then publish for the club."
            : `The club's ${review.year} awards, worked out from everyone's votes and rankings.`
        }
        actions={
          review.awards.some(isPresented) && (
            <Button asChild variant="outline">
              <Link
                href={`/book-clubs/${bookClubId}/year-review/present?year=${review.year}`}
              >
                <PresentationIcon aria-hidden />
                Present
              </Link>
            </Button>
          )
        }
      />

      {review.canEdit && (
        <PublishBar
          bookClubId={bookClubId}
          year={review.year}
          publishedAt={review.publishedAt}
        />
      )}

      {review.awards.length === 0 ? (
        <EmptyState
          icon={<GiftIcon />}
          title={
            review.publishedAt
              ? "No awards to show"
              : `The ${review.year} year in review isn't out yet`
          }
          description={
            review.publishedAt
              ? "There isn't enough data for any award this year."
              : "Your club's admins will publish it when it's ready."
          }
        />
      ) : (
        <>
          <YearHero
            year={review.year}
            numbers={numbers}
            bookClubId={bookClubId}
            canEdit={review.canEdit}
          />
          <div className="space-y-10">
            {sections.map((section) => (
              <Section
                key={section.title}
                title={section.title}
                description={section.description}
              >
                <div className="space-y-4">{section.awards.map(card)}</div>
              </Section>
            ))}
          </div>
        </>
      )}

      {waiting.length > 0 && (
        <Section
          className="mt-10"
          title="Waiting for more data"
          description="Members won't see these until there's enough data."
        >
          <div className="space-y-4">{waiting.map(card)}</div>
        </Section>
      )}
    </>
  );
}
