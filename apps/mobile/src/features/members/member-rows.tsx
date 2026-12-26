import { StyleSheet, View } from "react-native";
import type { ClubMember } from "@readers-choice/contract/clubs";
import { useSession } from "@/auth";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { RowGroup } from "@/components/row-group";
import { colors, space } from "@/theme";
import { MemberLine } from "./member-line";

/** Everyone in the club. Each row but your own opens what you can do. */
export function MemberRows({
  bookClubId,
  members,
  canManage,
}: {
  bookClubId: string;
  members: ClubMember[];
  canManage: boolean;
}) {
  const session = useSession();
  const myId = session.status === "signedIn" ? session.user.id : null;

  return (
    <RowGroup>
      {members.map((member) => {
        const line = <MemberLine member={member} isSelf={member.id === myId} />;
        if (!canManage && member.id === myId) {
          return (
            <View key={member.id} accessible style={styles.row}>
              {line}
            </View>
          );
        }
        return (
          <PressableLink
            key={member.id}
            href={{
              pathname: "/clubs/[id]/members/[userId]",
              params: { id: bookClubId, userId: member.id },
            }}
            accessibilityLabel={[
              member.name,
              member.isAdmin && "Admin",
              member.email,
            ]
              .filter(Boolean)
              .join(", ")}
            accessibilityHint={
              canManage
                ? "Change their role or remove them"
                : "Report or block them"
            }
            style={styles.row}
          >
            {line}
            <Icon name="chevron-forward" color={colors.mutedForeground} />
          </PressableLink>
        );
      })}
    </RowGroup>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
});
