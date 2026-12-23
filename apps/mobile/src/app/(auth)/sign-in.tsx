import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { sessions } from "@/auth";
import { deviceName } from "@/auth/device-name";
import { getGoogleIdToken, googleSignInAvailable } from "@/auth/google";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { usePendingInvite } from "@/features/invites/use-pending-invite";
import { colors, space } from "@/theme";

/**
 * On success the root layout swaps to the signed-in screens.
 */
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"password" | "google" | null>(null);
  const signingIn = useRef(false);
  const router = useRouter();
  const invite = usePendingInvite();

  async function submit(method: "password" | "google") {
    if (
      signingIn.current ||
      (method === "password" && (!email.trim() || !password))
    ) {
      return;
    }
    signingIn.current = true;
    setPending(method);
    setError(null);
    try {
      if (method === "google") {
        const idToken = await getGoogleIdToken();
        if (!idToken) return;
        const result = await sessions.signInWithGoogle({
          idToken,
          deviceName: deviceName(),
        });
        if (!result.success) setError(result.error);
      } else {
        const result = await sessions.signInWithPassword({
          email,
          password,
          deviceName: deviceName(),
        });
        if (!result.success) setError(result.error);
      }
    } catch {
      setError(
        method === "google"
          ? "Google sign-in failed. Please try again."
          : "Sign-in failed. Please try again."
      );
    } finally {
      signingIn.current = false;
      setPending(null);
    }
  }

  return (
    <Screen scroll>
      <View style={styles.page}>
        <View>
          <Text variant="eyebrow" style={styles.eyebrow}>
            Book club, sorted
          </Text>
          <Text variant="hero" accessibilityRole="header">
            Readers&apos; Choice
          </Text>
          <Text variant="lead" muted style={styles.lead}>
            {invite
              ? "Sign in to join the club you're invited to."
              : "Sign in to see your book clubs."}
          </Text>
        </View>

        <View style={styles.form}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => submit("password")}
          />
          {error && <Alert message={error} />}
          <Button
            title="Sign in"
            onPress={() => submit("password")}
            pending={pending === "password"}
            disabled={pending === "google" || !email.trim() || !password}
          />
          {googleSignInAvailable && (
            <Button
              title="Sign in with Google"
              variant="secondary"
              onPress={() => submit("google")}
              pending={pending === "google"}
              disabled={pending === "password"}
            />
          )}
          <Button
            title="New here? Create an account"
            variant="secondary"
            disabled={pending !== null}
            onPress={() => router.push("/create-account")}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[10], paddingTop: space[12] },
  eyebrow: { color: colors.primary },
  lead: { marginTop: space[4] },
  form: { gap: space[4] },
});
