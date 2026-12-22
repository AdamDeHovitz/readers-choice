import type { ReactNode } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { space } from "@/theme";

/** A modal's or sheet's scrolling content, which makes room for the keyboard. */
export function FormScreen({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: space[6],
    padding: space[6],
    paddingTop: space[8],
    paddingBottom: space[12],
  },
});
