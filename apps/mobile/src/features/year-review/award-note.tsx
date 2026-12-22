import { StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { palette, space } from "@/theme";

/** An admin's comment on an award, set off by a rule down its side. */
export function AwardNote({
  children,
  color,
}: {
  children: string;
  /** On a rust surface. */
  color?: string;
}) {
  return (
    <View style={styles.note}>
      <Text style={color ? { color } : undefined}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    borderLeftWidth: 2,
    borderLeftColor: palette.rust[300],
    paddingLeft: space[3],
  },
});
