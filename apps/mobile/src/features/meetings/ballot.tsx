import { Pressable, StyleSheet, View } from "react-native";
import {
  getMeeting,
  saveRanking,
  setVote,
  setVotingMethod,
  type Meeting,
  type Nomination,
} from "@readers-choice/contract/meetings";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Icon } from "@/components/icon";
import { RowGroup } from "@/components/row-group";
import { SegmentedControl } from "@/components/segmented-control";
import { Text } from "@/components/text";
import { RankBooks } from "@/features/books/rank-books";
import { confirm } from "@/lib/confirm";
import { colors, radius, space } from "@/theme";
import type { Availability } from "@/features/libraries/availability-line";
import { ChooseLibraries } from "@/features/libraries/book-availability";
import { useAvailability } from "@/features/libraries/use-availability";
import { NominationRow } from "./nomination-row";

const METHODS = [
  { value: "approval", label: "Vote for any" },
  { value: "ranked", label: "Rank them" },
] as const;

/** The viewer's ballot while voting is open. Every change saves itself. */
export function Ballot({ meeting }: { meeting: Meeting }) {
  const availability = useAvailability(meeting.id);
  const method = meeting.ballot.method ?? "approval";
  const cached = { query: getMeeting, queryInput: { meetingId: meeting.id } };
  const switchMethod = useOperationMutation(setVotingMethod, {
    ...cached,
    update: (data: Meeting, input) => ({
      ...data,
      ballot: { method: input.method, ranking: [] },
      nominations: data.nominations.map((n) => ({ ...n, userHasVoted: false })),
    }),
    serial: true,
  });

  async function changeMethod(next: "approval" | "ranked") {
    const hasVotes =
      method === "approval"
        ? meeting.nominations.some((n) => n.userHasVoted)
        : meeting.ballot.ranking.length > 0;
    if (
      hasVotes &&
      !(await confirm({
        title: "Start your ballot over?",
        message:
          next === "ranked"
            ? "Switching to ranking clears the votes you've cast."
            : "Switching to votes clears your ranking.",
        confirmLabel: "Switch",
      }))
    ) {
      return;
    }
    switchMethod.mutate({ meetingId: meeting.id, method: next });
  }

  return (
    <View style={styles.ballot}>
      <SegmentedControl
        label="How you vote"
        options={METHODS}
        value={method}
        onChange={(next) => void changeMethod(next)}
        disabled={switchMethod.isPending}
      />
      {switchMethod.isError && <Alert message={switchMethod.error.message} />}
      {method === "approval" ? (
        <ApprovalBallot meeting={meeting} lineFor={availability.line} />
      ) : (
        <RankedBallot
          meeting={meeting}
          lineFor={availability.line}
          hasLibraries={!!availability.hasLibraries}
        />
      )}
      {availability.hasLibraries === false && <ChooseLibraries />}
    </View>
  );
}

interface BallotProps {
  meeting: Meeting;
  /** How soon the member could borrow a book. */
  lineFor: (bookOptionId: string) => Availability | null;
}

/** Vote for as many books as you like. */
function ApprovalBallot({ meeting, lineFor }: BallotProps) {
  return (
    <>
      <Text variant="caption" muted>
        Vote for every book you&apos;d read. Counts stay hidden until voting
        closes.
      </Text>
      <RowGroup>
        {meeting.nominations.map((nomination) => (
          <ApprovalRow
            key={nomination.id}
            meetingId={meeting.id}
            nomination={nomination}
            availability={lineFor(nomination.id)}
          />
        ))}
      </RowGroup>
    </>
  );
}

/** Has its own mutation, so a vote that fails says so on its own row. */
function ApprovalRow({
  meetingId,
  nomination,
  availability,
}: {
  meetingId: string;
  nomination: Nomination;
  availability: Availability | null;
}) {
  const vote = useOperationMutation(setVote, {
    query: getMeeting,
    queryInput: { meetingId },
    update: (data: Meeting, { bookOptionId, voted }) => ({
      ...data,
      nominations: data.nominations.map((n) =>
        n.id === bookOptionId ? { ...n, userHasVoted: voted } : n
      ),
    }),
    serial: true,
  });
  return (
    <>
      <NominationRow
        meetingId={meetingId}
        nomination={nomination}
        availability={availability}
        action={
          <VoteButton
            nomination={nomination}
            onPress={() =>
              vote.mutate({
                bookOptionId: nomination.id,
                voted: !nomination.userHasVoted,
              })
            }
          />
        }
      />
      {vote.isError && (
        <View style={styles.rowError}>
          <Alert message={vote.error.message} />
        </View>
      )}
    </>
  );
}

function VoteButton({
  nomination: { book, userHasVoted },
  onPress,
}: {
  nomination: Nomination;
  onPress: () => void;
}) {
  const color = userHasVoted ? colors.primaryForeground : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        userHasVoted ? `Voted for ${book.title}` : `Vote for ${book.title}`
      }
      accessibilityState={{ selected: userHasVoted }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.vote,
        userHasVoted && styles.voted,
        pressed && styles.pressed,
      ]}
    >
      {userHasVoted && <Icon name="checkmark" size={18} color={color} />}
      <Text variant="bodyBold" style={{ color }}>
        {userHasVoted ? "Voted" : "Vote"}
      </Text>
    </Pressable>
  );
}

/** Put the books you'd read in order, best first. */
function RankedBallot({
  meeting,
  lineFor,
  hasLibraries,
}: BallotProps & { hasLibraries: boolean }) {
  const save = useOperationMutation(saveRanking, {
    query: getMeeting,
    queryInput: { meetingId: meeting.id },
    update: (data: Meeting, { ranking }) => ({
      ...data,
      ballot: { ...data.ballot, ranking },
    }),
    serial: true,
  });
  const { ranking } = meeting.ballot;
  const setRanking = (next: string[]) =>
    save.mutate({ meetingId: meeting.id, ranking: next });

  const ranked = ranking.flatMap(
    (id) => meeting.nominations.find((n) => n.id === id) ?? []
  );
  const unranked = meeting.nominations.filter((n) => !ranking.includes(n.id));

  return (
    <>
      <Text variant="caption" muted>
        {ranked.length === 0
          ? "Add the books you'd read, favorite first."
          : "Drag to reorder. Your vote moves down the list if a favorite is knocked out."}
      </Text>
      {save.isError && <Alert message={save.error.message} />}
      <RankBooks
        ranked={ranked}
        others={unranked}
        tall={hasLibraries}
        othersTitle="Not on your ballot"
        titleOf={(nomination) => nomination.book.title}
        removeLabel={(title) => `Take ${title} off your ranking`}
        renderBook={(nomination, action) => (
          <NominationRow
            meetingId={meeting.id}
            nomination={nomination}
            // A ranked row has a fixed height, with no room for the note.
            detail={
              ranking.includes(nomination.id) ? null : nomination.nominationNote
            }
            availability={lineFor(nomination.id)}
            action={action}
          />
        )}
        onChange={setRanking}
      />
    </>
  );
}

const styles = StyleSheet.create({
  ballot: { gap: space[3] },
  vote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[1],
    minWidth: 84,
    minHeight: 44,
    marginRight: space[3],
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  voted: { backgroundColor: colors.primary },
  pressed: { opacity: 0.6 },
  rowError: { paddingHorizontal: space[3], paddingBottom: space[3] },
});
