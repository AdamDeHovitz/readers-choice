import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import {
  defaultYearReviewYear,
  yearReviewBlocker,
} from "@readers-choice/core/year-review/season";
import { loadPageData } from "@/app/_operations/page-data";
import { getYearReview } from "@/server/operations/year-review";
import { Presentation } from "@/components/year-review/present/presentation";
import {
  isPresented,
  presentationSteps,
} from "@/components/year-review/present/steps";

export const metadata: Metadata = { title: "Year in review" };

// The browser chrome matches the rust slides.
export const viewport: Viewport = { themeColor: "#994636" };

/**
 * The year in review as a full-screen slideshow, to show the club on a TV.
 * Outside the club shell, and shows only what members see.
 */
export default async function PresentYearReviewPage({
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
  const reviewHref = `/book-clubs/${bookClubId}/year-review?year=${year}`;

  if (yearReviewBlocker(year)) redirect(reviewHref);
  const review = await loadPageData(
    getYearReview,
    { bookClubId, year },
    { onRefused: () => redirect(`/book-clubs/${bookClubId}`) }
  );

  // Nothing to present (not published yet, or no award has enough data):
  // the review page says why.
  if (!review.awards.some(isPresented)) redirect(reviewHref);

  return (
    <Presentation
      steps={presentationSteps(review.year, review.awards)}
      exitHref={reviewHref}
    />
  );
}
