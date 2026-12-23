import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { Platform, Share } from "react-native";
import {
  getCalendarFeed,
  resetCalendarFeed,
} from "@readers-choice/contract/calendar";
import {
  calendarFeedUrl,
  calendarSubscribeLinks,
} from "@readers-choice/core/club-calendar";
import { API_URL } from "@/api/config";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { QueryError } from "@/components/query-error";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";

/** Follow the club's meetings in a calendar app. The link is made on opening. */
export function SubscribeCalendar({ bookClubId }: { bookClubId: string }) {
  const feed = useOperationMutation(getCalendarFeed);
  const reset = useOperationMutation(resetCalendarFeed);
  const [noCalendar, setNoCalendar] = useState(false);
  const { mutate } = feed;
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    mutate({ bookClubId });
  }, [mutate, bookClubId]);

  // A reset that failed may still have replaced the link, so handleReset asks
  // for the current one again: never offer one that might be dead.
  const settled = !feed.isPending && !reset.isPending;
  const token = settled ? (reset.data ?? feed.data)?.token : undefined;
  const url = token && calendarFeedUrl(API_URL, token);

  async function subscribe() {
    if (!url) return;
    try {
      setNoCalendar(false);
      await Linking.openURL(calendarSubscribeLinks(url).webcal);
    } catch {
      setNoCalendar(true);
    }
  }

  async function handleReset() {
    const sure = await confirm({
      title: "Reset your calendar link?",
      message:
        "Calendars using the current link stop updating, and you'll need to subscribe again.",
      confirmLabel: "Reset link",
    });
    if (!sure) return;
    reset.mutate({ bookClubId }, { onError: () => mutate({ bookClubId }) });
  }

  return (
    <>
      <Section
        title="Add to calendar"
        description="The club's meetings show up in your calendar. New ones and changes arrive by themselves."
      >
        {feed.isError && (
          <QueryError
            error={feed.error}
            retry={() => feed.mutate({ bookClubId })}
          />
        )}
        {noCalendar && (
          <Alert message="No calendar app opened. Share the link instead, and add it in your calendar app." />
        )}
        <Button
          title="Add to Apple Calendar"
          icon="calendar-outline"
          pending={!settled}
          disabled={!url}
          onPress={() => void subscribe()}
        />
      </Section>
      <Section
        title="Google or Outlook"
        description="Google Calendar only adds calendars on a computer. Send yourself the link, then choose Other calendars, From URL. In Outlook, choose Add calendar, Subscribe from web."
      >
        <Button
          title="Share link"
          icon="share-outline"
          variant="secondary"
          disabled={!url}
          onPress={() => {
            if (!url) return;
            void Share.share(
              Platform.OS === "ios" ? { url } : { message: url }
            );
          }}
        />
        <Text variant="caption" muted>
          This link is just for you: anyone who has it can see the club&apos;s
          meetings.
        </Text>
      </Section>
      {reset.isError && <Alert message={reset.error.message} />}
      {url && (
        <RowGroup>
          <ActionRow
            label="Reset my calendar link"
            destructive
            onPress={() => void handleReset()}
          />
        </RowGroup>
      )}
    </>
  );
}
