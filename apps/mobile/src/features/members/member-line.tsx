import { StyleSheet, View } from "react-native";
import type { ClubMember } from "@readers-choice/contract/clubs";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { space } from "@/theme";

/** A member's picture, name, role and email. */
export function MemberLine({
  member,
  isSelf,
}: {
  member: ClubMember;
  isSelf: boolean;
}) {
  const largeText = useLargeText();
  return (
    <View style={styles.line}>
      <Avatar person={member} />
      <View style={styles.text}>
        <View style={[styles.name, largeText && styles.wrap]}>
          <Text
            variant="bodyBold"
            numberOfLines={largeText ? 2 : 1}
            style={styles.shrink}
          >
            {member.name}
          </Text>
          {/* Apart, so a long name is cut short before this is. */}
          {isSelf && <Text muted>(You)</Text>}
          {member.isAdmin && <Badge label="Admin" />}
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
  wrap: { flexWrap: "wrap" },
  shrink: { flexShrink: 1 },
});
