import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";
import {
  removeMember,
  setMemberAdmin,
  type ClubMember,
} from "@readers-choice/contract/clubs";
import { useOperationMutation } from "@/api/queries";
import { useSession } from "@/auth";
import { Alert } from "@/components/alert";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { useReport } from "@/lib/report";
import { colors, space } from "@/theme";
import { MemberLine } from "./member-line";

/**
 * Report a member. Admins also change their role, or remove them. An invite link never expires, so
 * removing also turns it off unless the admin says not to: otherwise they
 * could walk back in.
 */
export function ManageMember({
  bookClubId,
  member: current,
  inviteActive,
  canManage,
  onDone,
}: {
  bookClubId: string;
  /** Undefined once they've left or been removed. */
  member: ClubMember | undefined;
  inviteActive: boolean;
  /** Whether the viewer is an admin. */
  canManage: boolean;
  onDone: () => void;
}) {
  // As they were when the sheet opened: a change refreshes the list before the
  // sheet closes, and shouldn't rewrite it on the way out.
  const [member] = useState(current);
  const [resetInvites, setResetInvites] = useState(true);
  const session = useSession();
  const report = useReport();
  const setAdmin = useOperationMutation(setMemberAdmin);
  const remove = useOperationMutation(removeMember);
  const busy =
    setAdmin.isPending ||
    remove.isPending ||
    setAdmin.isSuccess ||
    remove.isSuccess;
  // Still shown while the removal that turns the link off finishes.
  const offerReset =
    inviteActive || (busy && remove.variables?.resetInvites === true);
  const error = setAdmin.error ?? remove.error;

  if (!member) return <Alert message="They're not in this club any more." />;
  const { id: userId, name, isAdmin } = member;
  const isSelf = session.status === "signedIn" && session.user.id === userId;

  async function toggleAdmin() {
    if (isSelf) {
      const sure = await confirm({
        title: "Stop being an admin?",
        message: "Only another admin can make you one again.",
        confirmLabel: "Stop being an admin",
      });
      if (!sure) return;
    }
    remove.reset();
    setAdmin.mutate(
      { bookClubId, userId, isAdmin: !isAdmin },
      { onSuccess: onDone }
    );
  }

  async function handleRemove() {
    const sure = await confirm({
      title: `Remove ${name}?`,
      message: "They'll lose access to the club's meetings and votes.",
      confirmLabel: "Remove",
    });
    if (!sure) return;
    setAdmin.reset();
    remove.mutate(
      { bookClubId, userId, resetInvites: inviteActive && resetInvites },
      { onSuccess: onDone }
    );
  }

  return (
    <View style={styles.page}>
      <MemberLine member={member} isSelf={isSelf} />
      {error && <Alert message={error.message} />}
      {canManage && (
        <RowGroup>
          <ActionRow
            label={isAdmin ? "Remove as admin" : "Make admin"}
            destructive={isAdmin}
            disabled={busy}
            onPress={() => void toggleAdmin()}
          />
        </RowGroup>
      )}
      {!isSelf && (
        <RowGroup>
          <ActionRow
            label={`Report ${name}`}
            disabled={busy}
            onPress={() =>
              void report({ kind: "person", bookClubId, userId }, name)
            }
          />
        </RowGroup>
      )}
      {canManage && !isSelf && (
        <RowGroup>
          {offerReset && (
            <View style={styles.toggle}>
              <View style={styles.toggleText}>
                <Text>Turn off the invite link too</Text>
                <Text variant="caption" muted>
                  Anyone who has it, including {name}, can use it to join. You
                  can make a new one any time.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Turn off the invite link too"
                value={resetInvites}
                onValueChange={setResetInvites}
                disabled={busy}
                trackColor={{ true: colors.primary }}
              />
            </View>
          )}
          <ActionRow
            label="Remove from club"
            destructive
            disabled={busy}
            onPress={() => void handleRemove()}
          />
        </RowGroup>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[6] },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  toggleText: { flex: 1 },
});
