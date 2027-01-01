import { StyleSheet, View } from "react-native";
import { Text } from "@/components/text";
import { colors, fontFamily, space } from "@/theme";

/** Why a book was nominated, set off as a quote, and by whom if that's known. */
export function NominationNote({
  note,
  nominator,
}: {
  note: string | null;
  nominator: string | null;
}) {
  if (!note && !nominator) return null;
  return (
    <View style={styles.note}>
      {note && <Text style={styles.quote}>{note}</Text>}
      {nominator && (
        <Text variant="caption" muted>
          Nominated by {nominator}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    gap: space[1],
    paddingLeft: space[3],
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
  },
  quote: { fontFamily: fontFamily.bodyItalic },
});
