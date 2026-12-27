import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { colors, radius, space } from "@/theme";
import { offerDismissal } from "./offer-dismissal";
import { usePushPermission } from "./use-push";

/**
 * Offers notifications once there's something to hear about. iOS asks only
 * once, so this asks first, and "Not now" leaves the question for Settings.
 */
export function NotificationOffer({ message }: { message: string }) {
  const { permission, ask } = usePushPermission();
  const [dismissed, setDismissed] = useState(true); // until we know
  useEffect(() => {
    offerDismissal.load().then(setDismissed, () => {});
  }, []);
  if (permission !== "undetermined" || dismissed) return null;

  return (
    <View style={styles.card}>
      <Text>{message}</Text>
      <View style={styles.buttons}>
        <Button
          title="Not now"
          variant="secondary"
          style={styles.button}
          onPress={() => {
            setDismissed(true);
            void offerDismissal.save();
          }}
        />
        <Button
          title="Notify me"
          style={styles.button}
          onPress={() => void ask()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[4],
    padding: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  buttons: { flexDirection: "row", gap: space[3] },
  button: { flex: 1, paddingHorizontal: space[3] },
});
