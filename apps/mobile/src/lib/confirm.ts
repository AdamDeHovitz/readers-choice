import { Alert } from "react-native";

/**
 * Ask before something that's hard to take back. Resolves true if the user
 * confirms. `destructive: false` for choices that lose nothing.
 */
export function confirm({
  title,
  message,
  confirmLabel,
  destructive = true,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      {
        text: confirmLabel,
        style: destructive ? "destructive" : "default",
        onPress: () => resolve(true),
      },
    ]);
  });
}
