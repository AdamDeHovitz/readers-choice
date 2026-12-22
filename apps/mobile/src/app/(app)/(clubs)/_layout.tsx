import { Stack } from "expo-router";
import { sheetOptions, stackOptions } from "@/theme/stack-options";

// Opening a club from another tab still leaves My clubs underneath to go back to.
export const unstable_settings = { initialRouteName: "index" };

/** My clubs, and everything inside a club. */
export default function ClubsStack() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: "My clubs" }} />
      <Stack.Screen name="new-club" options={sheetOptions} />
      <Stack.Screen name="clubs/[id]/index" options={{ title: "" }} />
      <Stack.Screen
        name="clubs/[id]/schedule"
        options={{ title: "Schedule" }}
      />
      <Stack.Screen
        name="clubs/[id]/schedule-meeting"
        options={{ title: "Schedule a meeting", presentation: "modal" }}
      />
      <Stack.Screen name="clubs/[id]/themes" options={{ title: "Themes" }} />
    </Stack>
  );
}
