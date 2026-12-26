import { StyleSheet } from "react-native";
import type { ReportTarget } from "@readers-choice/contract/moderation";
import { useReport } from "@/lib/report";
import { space } from "@/theme";
import { Text } from "./text";

/** A quiet way to report the text above it. */
export function ReportLink({
  label,
  target,
  what,
}: {
  label: string;
  target: ReportTarget;
  /** For the title: "this theme". */
  what: string;
}) {
  const report = useReport();
  return (
    <Text
      accessibilityRole="button"
      variant="caption"
      muted
      style={styles.link}
      onPress={() => void report(target, what)}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: {
    alignSelf: "flex-start",
    paddingVertical: space[2],
    textDecorationLine: "underline",
  },
});
