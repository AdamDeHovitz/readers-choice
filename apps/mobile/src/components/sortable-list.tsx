import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors, space } from "@/theme";
import { Icon } from "./icon";

/** Where each row sits, by id. */
type Positions = Record<string, number>;

function toPositions(ids: readonly string[]): Positions {
  return Object.fromEntries(ids.map((id, index) => [id, index]));
}

/** `positions` with one row moved, and the rows between shifted to fit. */
function moveRow(positions: Positions, id: string, to: number): Positions {
  "worklet";
  const from = positions[id];
  const next: Positions = {};
  for (const other in positions) {
    const at = positions[other];
    if (other === id) next[other] = to;
    else if (at > from && at <= to) next[other] = at - 1;
    else if (at < from && at >= to) next[other] = at + 1;
    else next[other] = at;
  }
  return next;
}

/**
 * Rows to put in order by dragging their handles. VoiceOver moves a row by
 * swiping up or down on its handle. Rows share one fixed height, and the
 * list doesn't scroll by itself: put it in the screen's ScrollView.
 */
export function SortableList<Item extends { id: string }>({
  items,
  rowHeight,
  itemLabel,
  renderItem,
  onReorder,
}: {
  items: readonly Item[];
  rowHeight: number;
  /** Names a row for VoiceOver, e.g. a book's title. */
  itemLabel: (item: Item) => string;
  renderItem: (item: Item, index: number) => ReactNode;
  /** The new order, once a row is dropped somewhere else. */
  onReorder: (ids: string[]) => void;
}) {
  const ids = items.map((item) => item.id);
  const order = ids.join();
  const positions = useSharedValue(toPositions(ids));
  const dragged = useSharedValue<string | null>(null);

  useEffect(() => {
    positions.set(toPositions(order ? order.split(",") : []));
  }, [order, positions]);

  function drop(dropped: Positions) {
    const next = Object.keys(dropped).sort((a, b) => dropped[a] - dropped[b]);
    if (next.join() !== order) onReorder(next);
  }

  function step(index: number, by: 1 | -1) {
    const to = index + by;
    if (to < 0 || to >= ids.length) return;
    onReorder(ids.with(index, ids[to]).with(to, ids[index]));
  }

  return (
    <View style={{ height: items.length * rowHeight }}>
      {items.map((item, index) => (
        <SortableRow
          key={item.id}
          id={item.id}
          index={index}
          count={items.length}
          height={rowHeight}
          label={itemLabel(item)}
          positions={positions}
          dragged={dragged}
          onDrop={drop}
          onStep={(by) => step(index, by)}
        >
          {renderItem(item, index)}
        </SortableRow>
      ))}
    </View>
  );
}

function SortableRow({
  id,
  index,
  count,
  height,
  label,
  positions,
  dragged,
  onDrop,
  onStep,
  children,
}: {
  id: string;
  index: number;
  count: number;
  height: number;
  label: string;
  positions: SharedValue<Positions>;
  dragged: SharedValue<string | null>;
  onDrop: (positions: Positions) => void;
  onStep: (by: 1 | -1) => void;
  children: ReactNode;
}) {
  const start = useSharedValue<Positions | null>(null);
  const dragY = useSharedValue(0);

  const pan = usePanGesture({
    // Any movement on the handle is a drag, before the page can scroll.
    minDistance: 1,
    onActivate: () => {
      "worklet";
      if (dragged.get() !== null) return; // one row at a time
      start.set(positions.get());
      dragY.set((positions.get()[id] ?? index) * height);
      dragged.set(id);
    },
    onUpdate: (event) => {
      "worklet";
      const from = start.get();
      if (dragged.get() !== id || !from) return;
      const y = Math.min(
        Math.max(from[id] * height + event.translationY, 0),
        (count - 1) * height
      );
      dragY.set(y);
      const to = Math.round(y / height);
      if (to !== positions.get()[id]) {
        positions.set(moveRow(positions.get(), id, to));
      }
    },
    onDeactivate: (event) => {
      "worklet";
      const from = start.get();
      if (dragged.get() !== id || !from) return;
      dragged.set(null);
      // iOS cancels the touch for a call or an app switch: put it back.
      if (event.canceled) positions.set(from);
      else scheduleOnRN(onDrop, positions.get());
    },
  });

  const placed = useAnimatedStyle(() => {
    const held = dragged.get() === id;
    // A row added since the last effect has no position yet.
    const y = (positions.get()[id] ?? index) * height;
    return {
      zIndex: held ? 1 : 0,
      shadowOpacity: held ? 0.18 : 0,
      transform: [
        {
          translateY: held
            ? dragY.get()
            : withSpring(y, { duration: 250, dampingRatio: 1 }),
        },
      ],
    };
  });

  return (
    <Animated.View style={[styles.row, { height }, placed]}>
      <View style={styles.content}>{children}</View>
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Reorder ${label}`}
          accessibilityValue={{ text: `${index + 1} of ${count}` }}
          accessibilityHint="Swipe up to move it higher, or down to move it lower."
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(event) =>
            onStep(event.nativeEvent.actionName === "increment" ? -1 : 1)
          }
          style={styles.handle}
        >
          <Icon name="reorder-three" size={26} color={colors.mutedForeground} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    shadowColor: colors.foreground,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  content: { flex: 1, justifyContent: "center" },
  handle: {
    width: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingRight: space[1],
  },
});
