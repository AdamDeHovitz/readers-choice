"use client";

import { useState } from "react";
import { CalendarPlusIcon } from "lucide-react";
import { getCalendarFeed, resetCalendarFeed } from "@/app/actions/calendar";
import { useAction } from "@/hooks/use-action";
import {
  calendarFeedUrl,
  calendarSubscribeLinks,
} from "@readers-choice/core/club-calendar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CopyLinkField } from "@/components/ui/copy-link-field";

interface SubscribeCalendarDialogProps {
  bookClubId: string;
  bookClubName: string;
}

/** Subscribe to the club's meetings in Google, Apple or Outlook calendars. */
export function SubscribeCalendarDialog({
  bookClubId,
  bookClubName,
}: SubscribeCalendarDialogProps) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const load = useAction(getCalendarFeed, {
    refresh: false,
    onSuccess: ({ token }) => setToken(token),
  });
  const reset = useAction(resetCalendarFeed, {
    refresh: false,
    onSuccess: ({ token }) => {
      setToken(token);
      setConfirmingReset(false);
    },
  });
  const error = load.error ?? reset.error;

  const feedUrl =
    typeof window !== "undefined" && token
      ? calendarFeedUrl(window.location.origin, token)
      : "";
  const links = feedUrl ? calendarSubscribeLinks(feedUrl) : null;

  function handleOpenChange(newOpen: boolean) {
    setOpen(newOpen);
    if (newOpen) {
      void load.run({ bookClubId });
    } else {
      setToken(null);
      setConfirmingReset(false);
      load.reset();
      reset.reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <CalendarPlusIcon aria-hidden />
          Add to calendar
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Subscribe to {bookClubName}</DialogTitle>
          <DialogDescription>
            Add the club&apos;s meetings to your calendar. New meetings and
            changes show up automatically.
          </DialogDescription>
        </DialogHeader>

        {load.pending && !token && (
          <p className="text-muted-foreground py-6 text-center text-sm">
            Loading your calendar link…
          </p>
        )}
        {links && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2">
              <Button asChild>
                <a href={links.google} target="_blank" rel="noreferrer">
                  Add to Google Calendar
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={links.webcal}>Add to Apple or Outlook calendar</a>
              </Button>
            </div>

            <CopyLinkField
              id="calendar-feed-url"
              label="Or copy the link into any calendar app"
              url={feedUrl}
            />

            <Alert>
              Google Calendar checks for changes every few hours, so updates can
              take up to a day to appear there. This link is just for you:
              don&apos;t share it.
            </Alert>

            {confirmingReset ? (
              <div className="space-y-2">
                <p className="text-sm">
                  Calendars using your current link will stop updating, and
                  you&apos;ll need to subscribe again.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    onClick={() => reset.run({ bookClubId })}
                    disabled={reset.pending}
                  >
                    Reset link
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setConfirmingReset(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="link"
                className="h-auto px-0"
                onClick={() => setConfirmingReset(true)}
              >
                Reset my calendar link
              </Button>
            )}
          </div>
        )}

        {error && <Alert variant="destructive">{error}</Alert>}
      </DialogContent>
    </Dialog>
  );
}
