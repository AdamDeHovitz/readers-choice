import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ComponentRef,
  type ReactNode,
} from "react";
import { ScrollView, StyleSheet, type View } from "react-native";
import { space } from "@/theme";

/** What a View's `ref` holds. */
type ViewRef = ComponentRef<typeof View>;

const RevealContext = createContext<(field: ViewRef | null) => void>(() => {});

/**
 * Scrolls the form so a field is at the top. iOS keeps the field itself clear
 * of the keyboard, but not the suggestions under it.
 */
export const useRevealField = () => useContext(RevealContext);

/** A modal's or sheet's scrolling content, which makes room for the keyboard. */
export function FormScreen({
  children,
  behindTabs = false,
}: {
  children: ReactNode;
  /** A pushed screen, whose content scrolls under the tab bar. */
  behindTabs?: boolean;
}) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ViewRef>(null);
  const reveal = useCallback((field: ViewRef | null) => {
    if (!content.current) return;
    field?.measureLayout(content.current, (_x, y) =>
      scroller.current?.scrollTo({ y: y - space[4] })
    );
  }, []);
  return (
    <ScrollView
      ref={scroller}
      innerViewRef={content}
      contentInsetAdjustmentBehavior={behindTabs ? "automatic" : "never"}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      // Dragging down puts the keyboard away, which return can't in a long field.
      keyboardDismissMode="interactive"
    >
      <RevealContext value={reveal}>{children}</RevealContext>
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
