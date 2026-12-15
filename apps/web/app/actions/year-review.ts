"use server";

import * as yearReview from "@/server/operations/year-review";
import { serverAction } from "@/app/_operations/server-action";

export const updateYearReviewAward = serverAction(
  yearReview.updateYearReviewAward
);
export const setYearReviewPublished = serverAction(
  yearReview.setYearReviewPublished
);
