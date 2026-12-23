import { StyleSheet, View } from "react-native";
import type { ClubMember } from "@readers-choice/contract/clubs";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Text } from "@/components/text";
import { space } from "@/theme";

/** A member's picture, name, role and email. */
export function MemberLine({
  member,
  isSelf,
}: {
  member: ClubMember;
  isSelf: boolean;
}) {
  return (
    <View style={styles.line}>
      <Avatar person={member} />
      <View style={styles.text}>
        <View style={styles.name}>
          <Text variant="bodyBold" numberOfLines={1} style={styles.shrink}>
            {member.name}
            {isSelf && <Text muted> (You)</Text>}
          </Text>
          {/* A View, or the badge sits at the top of the row. */}
          {member.isAdmin && (
            <View>
              <Badge label="Admin" />
            </View>
          )}
        </View>
        <Text variant="caption" muted numberOfLines={1}>
          {member.email}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flex: 1, flexDirection: "row", alignItems: "center", gap: space[3] },
  text: { flex: 1 },
  name: { flexDirection: "row", alignItems: "center", gap: space[2] },
  shrink: { flexShrink: 1 },
});
