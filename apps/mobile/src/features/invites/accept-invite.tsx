import { StyleSheet, View } from "react-native";
import type { getInvite } from "@readers-choice/contract/invites";
import { joinViaInvite } from "@readers-choice/contract/invites";
import type { OutputOf } from "@readers-choice/contract/operation";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { ClubTile } from "@/features/clubs/club-tile";
import { colors, space } from "@/theme";

/** An invite to a club: what it is, and one button to join (or open) it. */
export function AcceptInvite({
  code,
  invite,
  onOpen,
  onFailed,
}: {
  code: string;
  invite: OutputOf<typeof getInvite>;
  onOpen: () => void;
  /** The join may have worked and only its reply got lost: check again. */
  onFailed: () => void;
}) {
  const join = useOperationMutation(joinViaInvite);
  const { bookClubId, bookClubName, bookClubDescription } = invite;
  // Joining refreshes the invite just before the sheet closes; don't flash it.
  const isMember = invite.isMember && !join.isPending && !join.isSuccess;

  return (
    <View style={styles.page}>
      <View style={styles.heading}>
        <ClubTile club={{ id: bookClubId, name: bookClubName }} />
        <View style={styles.headingText}>
          <Text variant="eyebrow" style={styles.eyebrow}>
            {isMember ? "You're a member" : "You're invited"}
          </Text>
          <Text variant="title" accessibilityRole="header">
            {bookClubName}
          </Text>
        </View>
      </View>
      {bookClubDescription && <Text>{bookClubDescription}</Text>}
      {!isMember && (
        <Text muted>
          Members nominate books, vote on what the club reads next, and rank
          their favorites.
        </Text>
      )}
      {join.isError && !isMember && <Alert message={join.error.message} />}
      {isMember ? (
        <Button title="Open club" onPress={onOpen} />
      ) : (
        <Button
          title="Join club"
          pending={join.isPending}
          onPress={() =>
            join.mutate({ code }, { onSuccess: onOpen, onError: onFailed })
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[5] },
  heading: { flexDirection: "row", gap: space[4] },
  headingText: { flex: 1, gap: space[1] },
  eyebrow: { color: colors.primary },
});
