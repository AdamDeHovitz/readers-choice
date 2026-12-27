import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { queryClient } from "@/api/query-client";
import { sessions, useSession } from "@/auth";
import { colors } from "@/theme";
import { stackOptions } from "@/theme/stack-options";
import { fontFiles } from "@/theme/fonts";

// Keep the splash screen up until the fonts and the saved session are
// loaded, so nothing flashes in the system font or on the wrong screen.
void SplashScreen.preventAutoHideAsync();
void sessions.restore();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const session = useSession();
  const ready =
    (fontsLoaded || fontError !== null) && session.status !== "loading";

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  const signedIn = session.status === "signedIn";

  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            {/* Signed-out and signed-in screens never mix: each group is only
            reachable while its guard holds. */}
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="(auth)/sign-in" />
              <Stack.Screen
                name="(auth)/create-account"
                options={{
                  ...stackOptions,
                  headerShown: true,
                  title: "Create account",
                  headerBackTitle: "Sign in",
                }}
              />
              <Stack.Screen
                name="(auth)/forgot-password"
                options={{
                  ...stackOptions,
                  headerShown: true,
                  title: "Forgot password",
                  headerBackTitle: "Sign in",
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
          </Stack>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
