import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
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
import { Icon, type IconName } from "@/components/icon";
import { RowGroup } from "@/components/row-group";
import { SegmentedControl } from "@/components/segmented-control";
import { SortableList } from "@/components/sortable-list";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { colors, radius, space } from "@/theme";
import { NominationRow } from "./nomination-row";

const METHODS = [
  { value: "approval", label: "Vote for any" },
  { value: "ranked", label: "Rank them" },
] as const;

/** Fits a two-line title and an author, at the default text size. */
const RANKED_ROW_HEIGHT = 76;

/** The viewer's ballot while voting is open. Every change saves itself. */
export function Ballot({ meeting }: { meeting: Meeting }) {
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
        <ApprovalBallot meeting={meeting} />
      ) : (
        <RankedBallot meeting={meeting} />
      )}
    </View>
  );
}

/** Vote for as many books as you like. */
function ApprovalBallot({ meeting }: { meeting: Meeting }) {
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
}: {
  meetingId: string;
  nomination: Nomination;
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
function RankedBallot({ meeting }: { meeting: Meeting }) {
  const save = useOperationMutation(saveRanking, {
    query: getMeeting,
    queryInput: { meetingId: meeting.id },
    update: (data: Meeting, { ranking }) => ({
      ...data,
      ballot: { ...data.ballot, ranking },
    }),
    serial: true,
  });
  const { fontScale } = useWindowDimensions();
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
      {ranked.length > 0 && (
        <View style={styles.group}>
          <SortableList
            items={ranked}
            rowHeight={RANKED_ROW_HEIGHT * Math.max(fontScale, 1)}
            itemLabel={(nomination) => nomination.book.title}
            onReorder={setRanking}
            renderItem={(nomination, index) => (
              <View style={styles.rankedRow}>
                <Text variant="heading" style={styles.rank}>
                  {index + 1}
                </Text>
                <View style={styles.fill}>
                  <NominationRow
                    meetingId={meeting.id}
                    nomination={nomination}
                    detail={null}
                    action={
                      <IconButton
                        name="remove-circle-outline"
                        label={`Take ${nomination.book.title} off your ranking`}
                        onPress={() =>
                          setRanking(
                            ranking.filter((id) => id !== nomination.id)
                          )
                        }
                      />
                    }
                  />
                </View>
              </View>
            )}
          />
        </View>
      )}
      {unranked.length > 0 && (
        <View style={styles.unranked}>
          {ranked.length > 0 && (
            <Text variant="bodyBold">Not on your ballot</Text>
          )}
          <RowGroup>
            {unranked.map((nomination) => (
              <NominationRow
                key={nomination.id}
                meetingId={meeting.id}
                nomination={nomination}
                action={
                  <IconButton
                    name="add-circle"
                    label={`Rank ${nomination.book.title}`}
                    onPress={() => setRanking([...ranking, nomination.id])}
                  />
                }
              />
            ))}
          </RowGroup>
        </View>
      )}
    </>
  );
}

function IconButton({
  name,
  label,
  onPress,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Icon name={name} size={26} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ballot: { gap: space[3] },
  group: {
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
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
  rankedRow: { flexDirection: "row", alignItems: "center" },
  rank: { width: 40, paddingLeft: space[3], textAlign: "center" },
  fill: { flex: 1 },
  unranked: { gap: space[2], marginTop: space[2] },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
