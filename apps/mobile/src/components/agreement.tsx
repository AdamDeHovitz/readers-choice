import * as Linking from "expo-linking";
import { StyleSheet } from "react-native";
import { API_URL } from "@/api/config";
import { Text } from "./text";

/** What someone agrees to by signing in, with links to read it. */
export function Agreement() {
  const open = (path: string) => () => void Linking.openURL(API_URL + path);
  return (
    <Text muted style={styles.text}>
      By continuing, you agree to the{" "}
      <Text
        accessibilityRole="link"
        muted
        style={styles.link}
        onPress={open("/rules")}
      >
        community rules
      </Text>{" "}
      and{" "}
      <Text
        accessibilityRole="link"
        muted
        style={styles.link}
        onPress={open("/privacy")}
      >
        privacy policy
      </Text>
      .
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { textAlign: "center" },
  link: { textDecorationLine: "underline" },
});
