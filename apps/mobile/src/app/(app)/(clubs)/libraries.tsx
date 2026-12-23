import { Stack, useRouter } from "expo-router";
import { LibraryPicker } from "@/features/libraries/library-picker";

/** Settings' libraries screen, over the ballot, so voting keeps its place. */
export default function ChooseLibraries() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen
        options={{
          unstable_headerRightItems: () => [
            {
              type: "button",
              label: "Done",
              accessibilityLabel: "Done",
              variant: "done",
              onPress: () => router.back(),
            },
          ],
        }}
      />
      <LibraryPicker />
    </>
  );
}
