import { Stack } from "expo-router";
import { stackOptions } from "@/theme/stack-options";

export default function SettingsStack() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: "Settings" }} />
      <Stack.Screen name="libraries" options={{ title: "Libraries" }} />
    </Stack>
  );
}
