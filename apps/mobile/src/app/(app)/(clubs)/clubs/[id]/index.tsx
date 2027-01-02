import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import {
  getClubMembers,
  type ClubMembers,
} from "@readers-choice/contract/clubs";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { getThemeDeck } from "@readers-choice/contract/themes";
import { clubSetup } from "@readers-choice/core/club-setup";
import {
  clubHomeMeetings,
  upNextAction,
} from "@readers-choice/core/meeting-schedule";
import { count } from "@readers-choice/core/plural";
import { themesWaiting } from "@readers-choice/core/theme-deck";
import { defaultYearReviewYear } from "@readers-choice/core/year-review/season";
import { useOperationQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { LinkRow } from "@/components/link-row";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { ClubSetupCard } from "@/features/clubs/club-setup-card";
import { AboutBook } from "@/features/meetings/about-book";
import { LastRead } from "@/features/meetings/last-read";
import { OtherMeetingRow } from "@/features/meetings/other-meeting-row";
import { UpNextCard } from "@/features/meetings/up-next-card";
import { colors, space } from "@/theme";

/** A club's home (meetings.list): what's next, its book or the last one, and the club's screens. */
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

  const { next, others, lastRead } = clubHomeMeetings(data?.meetings ?? []);
  const setup = data?.canSchedule
    ? clubSetup({
        memberCount: data.club.memberCount,
        meetings: data.meetings,
      })
    : null;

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
            {setup && <ClubSetupCard bookClubId={id} setup={setup} />}
            {(next ?? !setup) && (
              <UpNextCard
                bookClubId={id}
                meeting={next}
                hasMeetings={data.meetings.length > 0}
                canManage={data.canSchedule}
                action={
                  next ? (
                    <Button
                      title={upNextAction(next, data.canSchedule)}
                      variant="secondary"
                      onPress={() =>
                        router.push({
                          pathname: "/meetings/[id]",
                          params: { id: next.id },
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
            )}
            {others.length > 0 && (
              <View style={styles.links}>
                {others.map((meeting) => (
                  <OtherMeetingRow
                    key={meeting.id}
                    meeting={meeting}
                    canManage={data.canSchedule}
                  />
                ))}
              </View>
            )}
            {next?.selectedBook && <AboutBook book={next.selectedBook} />}
            {lastRead?.selectedBook && (
              <LastRead
                bookClubId={id}
                meeting={lastRead}
                book={lastRead.selectedBook}
              />
            )}
            <View style={styles.links}>
              <LinkRow
                href={{ pathname: "/clubs/[id]/schedule", params: { id } }}
                icon="calendar-outline"
                label="Schedule"
                detail={
                  data.meetings.length > 0
                    ? count(data.meetings.length, "meeting")
                    : "No meetings yet"
                }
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
  return count(data.members.length, "member");
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
  links: { gap: space[3] },
});
