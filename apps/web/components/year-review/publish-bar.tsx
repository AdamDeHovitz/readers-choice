"use client";

import { setYearReviewPublished } from "@/app/actions/year-review";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LocalDate } from "@/components/ui/local-date";
import { useAction } from "@/hooks/use-action";

/** Admins: whether members can see the review, and the switch for it. */
export function PublishBar({
  bookClubId,
  year,
  publishedAt,
  canPublish,
}: {
  bookClubId: string;
  year: number;
  publishedAt: string | null;
  /** False until there's a book to review. */
  canPublish: boolean;
}) {
  const { run, pending, error } = useAction(setYearReviewPublished);
  const published = publishedAt !== null;
  const draftNote = canPublish
    ? "Only admins can see this. Awards update as votes and rankings come in."
    : `Only admins can see this. You can publish it once the club picks a book for a ${year} meeting.`;

  return (
    <div className="bg-card border-border mb-6 space-y-3 rounded-2xl border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {published ? (
            <Badge variant="primary">
              Published <LocalDate iso={publishedAt} format="date" />
            </Badge>
          ) : (
            <Badge>Draft</Badge>
          )}
          <p className="text-muted-foreground text-sm">
            {published
              ? "Members can see the awards you've left shown. Changes show up for them right away."
              : draftNote}
          </p>
        </div>
        {(published || canPublish) && (
          <Button
            variant={published ? "outline" : "default"}
            disabled={pending}
            onClick={() => run({ bookClubId, year, published: !published })}
          >
            {published ? "Unpublish" : "Publish to members"}
          </Button>
        )}
      </div>
      {error && <Alert variant="destructive">{error}</Alert>}
    </div>
  );
}
