import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { getMeetingResults } from "@readers-choice/contract/meetings";
import {
  getMeetingPhase,
  isVotingClosed,
} from "@readers-choice/core/meeting-schedule";
import { useOperationQuery } from "@/api/queries";
import { EmptyState } from "@/components/empty-state";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { RoundByRound, VoteWinner } from "@/features/meetings/results";
import { useMeeting } from "@/features/meetings/use-meeting";
import { space } from "@/theme";

const WINNER_LABELS = {
  nominating: "Currently leading",
  voting: "Currently leading",
  awaiting_finalization: "Winner",
  // The admin may have picked another book.
  finalized: "Vote winner",
} as const;

/** A meeting's vote, round by round (meetings.results). */
export default function MeetingResults() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const meeting = useMeeting();
  const query = useOperationQuery(getMeetingResults, { meetingId: id });
  const refreshControl = useRefreshControl(query);
  const results = query.data?.results;
  const phase = meeting.data && getMeetingPhase(meeting.data);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      refreshControl={refreshControl}
    >
      <QueryStatus query={query} loading="Counting the votes…" />
      {query.data && !results && (
        <EmptyState
          title="No results yet"
          description="They show up here once voting closes."
        />
      )}
      {results && (
        <>
          <VoteWinner
            results={results}
            label={phase && WINNER_LABELS[phase]}
            bookClubId={
              meeting.data && isVotingClosed(meeting.data)
                ? meeting.data.club.id
                : undefined
            }
          />
          {results.rounds.length > 0 && <RoundByRound results={results} />}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
});
