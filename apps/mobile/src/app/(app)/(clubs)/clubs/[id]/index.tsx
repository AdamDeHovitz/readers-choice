import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import {
  getClubMembers,
  type ClubMembers,
} from "@readers-choice/contract/clubs";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { getThemeDeck } from "@readers-choice/contract/themes";
import {
  getMeetingPhase,
  pickFeaturedMeeting,
  pickUpcomingMeeting,
  UP_NEXT_ACTIONS,
} from "@readers-choice/core/meeting-schedule";
import { themesWaiting } from "@readers-choice/core/theme-deck";
import { defaultYearReviewYear } from "@readers-choice/core/year-review/season";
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
  // Only for the rows' details, so the screen doesn't wait for them.
  const deck = useOperationQuery(getThemeDeck, { bookClubId: id });
  const people = useOperationQuery(getClubMembers, { bookClubId: id });
  const waiting = deck.data && themesWaiting(deck.data.cards);
  const refreshControl = useRefreshControl(query, deck, people);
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
              <LinkRow
                href={{ pathname: "/clubs/[id]/rankings", params: { id } }}
                icon="trophy-outline"
                label="Rankings"
                detail="Rank the year's books, and see the club's favorites"
              />
              <LinkRow
                href={{ pathname: "/clubs/[id]/year-review", params: { id } }}
                icon="gift-outline"
                label="Year in review"
                detail={`The club's ${defaultYearReviewYear()} awards`}
              />
              <LinkRow
                href={{ pathname: "/clubs/[id]/members", params: { id } }}
                icon="people-outline"
                label="Members"
                detail={peopleDetail(people.data)}
              />
            </View>
          </>
        )}
      </ScrollView>
    </>
  );
}

/** For the Members row: who's waiting on an admin, else how many there are. */
function peopleDetail(data: ClubMembers | undefined): string {
  if (!data) return "See who's in the club";
  const asking = data.admin?.requests.length ?? 0;
  if (asking > 0) return `${asking} asking to join`;
  const count = data.members.length;
  return `${count} ${count === 1 ? "member" : "members"}`;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
  links: { gap: space[3] },
});
