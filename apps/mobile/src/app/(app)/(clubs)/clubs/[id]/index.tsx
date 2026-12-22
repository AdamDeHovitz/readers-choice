import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { getThemeDeck } from "@readers-choice/contract/themes";
import {
  getMeetingPhase,
  pickFeaturedMeeting,
  pickUpcomingMeeting,
  UP_NEXT_ACTIONS,
} from "@readers-choice/core/meeting-schedule";
import { themesWaiting } from "@readers-choice/core/theme-deck";
import { useOperationQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { LinkRow } from "@/components/link-row";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { FeaturedBook } from "@/features/meetings/featured-book";
import { UpNextCard } from "@/features/meetings/up-next-card";
import { colors, space } from "@/theme";

/** A club's home (meetings.list): what's next, the featured book, and the club's screens. */
export default function ClubHome() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useOperationQuery(listClubMeetings, { bookClubId: id });
  // Only for the Themes row's detail, so the screen doesn't wait for it.
  const deck = useOperationQuery(getThemeDeck, { bookClubId: id });
  const waiting = deck.data && themesWaiting(deck.data.cards);
  const refreshControl = useRefreshControl(query, deck);
  const data = query.data;

  const now = new Date();
  const upcoming = data ? pickUpcomingMeeting(data.meetings, now) : null;
  const featured = data
    ? pickFeaturedMeeting(
        data.meetings.filter((m) => m.selectedBook),
        now
      )
    : null;
  const count = data?.meetings.length ?? 0;

  return (
    <>
      <Stack.Screen options={{ title: data?.club.name ?? "" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
      >
        <QueryStatus query={query} loading="Loading the club…" />
        {data && (
          <>
            <UpNextCard
              meeting={upcoming}
              action={
                upcoming ? (
                  <Button
                    title={UP_NEXT_ACTIONS[getMeetingPhase(upcoming)]}
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: "/meetings/[id]",
                        params: { id: upcoming.id },
                      })
                    }
                  />
                ) : (
                  <Button
                    title="Suggest a theme"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: "/clubs/[id]/themes",
                        params: { id },
                      })
                    }
                  />
                )
              }
            />
            {featured?.meeting.selectedBook && (
              <FeaturedBook
                meeting={featured.meeting}
                book={featured.meeting.selectedBook}
                label={featured.label}
              />
            )}
            <View style={styles.links}>
              <LinkRow
                href={{ pathname: "/clubs/[id]/schedule", params: { id } }}
                icon="calendar-outline"
                label="Schedule"
                detail={`${count} ${count === 1 ? "meeting" : "meetings"}`}
              />
              <LinkRow
                href={{ pathname: "/clubs/[id]/themes", params: { id } }}
                icon="sparkles-outline"
                label="Themes"
                detail={waiting ?? "Suggest themes and see the top ones"}
              />
            </View>
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
  links: { gap: space[3] },
});
