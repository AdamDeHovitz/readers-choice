import * as AppleAuthentication from "expo-apple-authentication";
import { StyleSheet, View } from "react-native";
import { radius } from "@/theme";

/** Apple's own button, which their rules ask for. As tall as `Button`. */
export function AppleButton({
  disabled,
  onPress,
}: {
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <View
      pointerEvents={disabled ? "none" : "auto"}
      style={disabled && styles.dimmed}
    >
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={radius.md}
        style={styles.button}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: "100%", height: 48 },
  dimmed: { opacity: 0.6 },
});
