import { Children, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useLargeText } from "@/lib/use-large-text";
import { space } from "@/theme";

/** Two Buttons sharing a row, or stacked when large text wouldn't fit. */
export function ButtonPair({ children }: { children: ReactNode }) {
  const largeText = useLargeText();
  return (
    <View style={[styles.pair, !largeText && styles.row]}>
      {Children.map(children, (button) => (
        <View style={!largeText && styles.half}>{button}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { gap: space[3] },
  row: { flexDirection: "row" },
  half: { flex: 1 },
});
