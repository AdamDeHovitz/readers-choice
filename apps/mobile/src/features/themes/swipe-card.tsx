import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  swipeVote,
  type ThemeCard as Card,
} from "@readers-choice/core/theme-deck";
import { THEME_VOTE_LABELS, type ThemeVote } from "@readers-choice/core/themes";
import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { colors, palette, space } from "@/theme";
import { ThemeCard } from "./theme-card";

/** Movement before a touch counts as a swipe, or as scrolling the page. */
const SLOP = 12;
const EXIT_MS = 220;

/** The top card: drag it right for interested, left for not. */
export function SwipeCard({
  card,
  onSwipe,
}: {
  card: Card;
  /** `dx` is where the drag let go, for LeavingCard to carry on from. */
  onSwipe: (vote: ThemeVote, dx: number) => void;
}) {
  const x = useSharedValue(0);

  function release(dx: number, velocityX: number, canceled: boolean) {
    // iOS cancels the touch for a call or an app switch: not an answer.
    const vote = canceled ? null : swipeVote(dx, velocityX);
    if (vote) onSwipe(vote, dx);
    else x.value = withSpring(0, { duration: 300, dampingRatio: 0.8 });
  }

  const pan = usePanGesture({
    activeOffsetX: [-SLOP, SLOP],
    failOffsetY: [-SLOP, SLOP],
    onUpdate: (event) => {
      "worklet";
      x.value = event.translationX;
    },
    onDeactivate: (event) => {
      "worklet";
      scheduleOnRN(
        release,
        event.translationX,
        event.velocityX,
        event.canceled
      );
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <DraggedCard card={card} x={x} testID="top-theme-card" />
    </GestureDetector>
  );
}

/** An answered card flying off, from where the drag let go of it. */
export function LeavingCard({
  card,
  vote,
  from,
  onGone,
}: {
  card: Card;
  vote: ThemeVote;
  from: number;
  onGone: () => void;
}) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(from);

  useEffect(() => {
    // Reduce Motion skips straight to the end.
    x.value = withTiming(
      (vote === "interested" ? 1.3 : -1.3) * width,
      { duration: EXIT_MS },
      () => {
        "worklet";
        scheduleOnRN(onGone);
      }
    );
    // Runs once: the card is already on its way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <DraggedCard card={card} x={x} />
    </View>
  );
}

function DraggedCard({
  card,
  x,
  testID,
}: {
  card: Card;
  x: SharedValue<number>;
  testID?: string;
}) {
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${x.value / 24}deg` }],
  }));
  return (
    <Animated.View style={[styles.fill, moved]}>
      <ThemeCard card={card} testID={testID} />
      <Stamp vote="interested" x={x} />
      <Stamp vote="not_interested" x={x} />
    </Animated.View>
  );
}

/** The answer a drag is heading for, fading in clear of the theme's name. */
function Stamp({ vote, x }: { vote: ThemeVote; x: SharedValue<number> }) {
  const yes = vote === "interested";
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(yes ? x.value : -x.value, [SLOP, 90], [0, 1], "clamp"),
  }));
  return (
    <Animated.View
      style={[styles.stamp, yes ? styles.stampYes : styles.stampNo, fade]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon
        name={yes ? "heart" : "close"}
        size={16}
        color={yes ? colors.primary : colors.foreground}
      />
      <Text variant="bodyBold">{THEME_VOTE_LABELS[vote]}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  stamp: {
    position: "absolute",
    bottom: space[4],
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    borderRadius: 999,
    backgroundColor: palette.cream[50],
  },
  stampYes: { left: space[8] },
  stampNo: { right: space[5] },
});
