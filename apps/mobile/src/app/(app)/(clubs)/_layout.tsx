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
      <Stack.Screen name="clubs/[id]/calendar" options={sheetOptions} />
      <Stack.Screen
        name="clubs/[id]/schedule-meeting"
        options={{ title: "Schedule a meeting", presentation: "modal" }}
      />
      <Stack.Screen
        name="clubs/[id]/log-past-meeting"
        options={{ title: "Log a past meeting", presentation: "modal" }}
      />
      <Stack.Screen
        name="clubs/[id]/members/index"
        options={{ title: "Members" }}
      />
      <Stack.Screen name="clubs/[id]/members/[userId]" options={sheetOptions} />
      <Stack.Screen name="clubs/[id]/invite" options={sheetOptions} />
      <Stack.Screen
        name="clubs/[id]/rankings/index"
        options={{ title: "Rankings" }}
      />
      <Stack.Screen
        name="clubs/[id]/books/[bookId]"
        options={{ title: "Book" }}
      />
      <Stack.Screen
        name="clubs/[id]/year-review/index"
        options={{ title: "Year in review" }}
      />
      <Stack.Screen
        name="clubs/[id]/year-review/[awardKey]"
        options={sheetOptions}
      />
      <Stack.Screen
        name="clubs/[id]/themes/index"
        options={{ title: "Themes" }}
      />
      <Stack.Screen name="clubs/[id]/themes/[themeId]" options={sheetOptions} />
      <Stack.Screen
        name="libraries"
        options={{ title: "Libraries", presentation: "modal" }}
      />
      <Stack.Screen name="join/[code]" options={sheetOptions} />
      <Stack.Screen name="meetings/[id]/index" options={{ title: "" }} />
      <Stack.Screen
        name="meetings/[id]/nominate"
        options={{ title: "Nominate a book", presentation: "modal" }}
      />
      <Stack.Screen
        name="meetings/[id]/edit"
        options={{ title: "Edit meeting", presentation: "modal" }}
      />
      <Stack.Screen
        name="meetings/[id]/results"
        options={{ title: "Voting results" }}
      />
      <Stack.Screen name="meetings/[id]/pick" options={sheetOptions} />
      <Stack.Screen
        name="meetings/[id]/books/[bookOptionId]"
        options={sheetOptions}
      />
    </Stack>
  );
}
