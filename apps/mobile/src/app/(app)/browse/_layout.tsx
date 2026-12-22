import { Stack } from "expo-router";
import { sheetOptions, stackOptions } from "@/theme/stack-options";

export const unstable_settings = { initialRouteName: "index" };

/** Finding a club, and joining it from a sheet. */
export default function BrowseStack() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: "Browse" }} />
      <Stack.Screen name="[id]" options={sheetOptions} />
    </Stack>
  );
}
