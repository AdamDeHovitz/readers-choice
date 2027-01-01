import type { ActionResult } from "@readers-choice/contract/result";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { sessions } from "@/auth";
import {
  appleSignInAvailable,
  forgetAppleName,
  getAppleCredential,
} from "@/auth/apple";
import { deviceName } from "@/auth/device-name";
import { getGoogleIdToken, googleSignInAvailable } from "@/auth/google";
import { Agreement } from "@/components/agreement";
import { Alert } from "@/components/alert";
import { AppleButton } from "@/components/apple-button";
import { Button } from "@/components/button";
import { Screen } from "@/components/screen";
import { Text } from "@/components/text";
import { TextField, type TextFieldRef } from "@/components/text-field";
import { usePendingInvite } from "@/features/invites/use-pending-invite";
import { useLargeText } from "@/lib/use-large-text";
import { colors, space } from "@/theme";

type Method = "password" | "google" | "apple";

const FAILED: Record<Method, string> = {
  password: "Sign-in failed. Please try again.",
  google: "Google sign-in failed. Please try again.",
  apple: "Apple sign-in failed. Please try again.",
};

/**
 * On success the root layout swaps to the signed-in screens.
 */
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Method | null>(null);
  const signingIn = useRef(false);
  const largeText = useLargeText();
  const passwordField = useRef<TextFieldRef>(null);
  const router = useRouter();
  const invite = usePendingInvite();

  /** Null if the person backed out of Google's or Apple's sheet. */
  async function signInWith(method: Method): Promise<ActionResult | null> {
    if (method === "google") {
      const idToken = await getGoogleIdToken();
      if (!idToken) return null;
      return sessions.signInWithGoogle({ idToken, deviceName: deviceName() });
    }
    if (method === "apple") {
      const credential = await getAppleCredential();
      if (!credential) return null;
      const result = await sessions.signInWithApple({
        ...credential,
        deviceName: deviceName(),
      });
      if (result.success) await forgetAppleName();
      return result;
    }
    return sessions.signInWithPassword({
      email,
      password,
      deviceName: deviceName(),
    });
  }

  async function submit(method: Method) {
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
      const result = await signInWith(method);
      if (result && !result.success) setError(result.error);
    } catch {
      setError(FAILED[method]);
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
          <Text
            variant="hero"
            accessibilityRole="header"
            // One line on the smallest phones too.
            numberOfLines={largeText ? undefined : 1}
            adjustsFontSizeToFit={!largeText}
          >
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
            autoCorrect={false}
            spellCheck={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordField.current?.focus()}
          />
          <TextField
            ref={passwordField}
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
            disabled={pending !== null || !email.trim() || !password}
          />
          <Button
            title="Forgot password?"
            variant="secondary"
            disabled={pending !== null}
            onPress={() =>
              router.push({ pathname: "/forgot-password", params: { email } })
            }
          />
          {appleSignInAvailable && (
            <AppleButton
              disabled={pending !== null}
              onPress={() => submit("apple")}
            />
          )}
          {googleSignInAvailable && (
            <Button
              title="Sign in with Google"
              variant="secondary"
              onPress={() => submit("google")}
              pending={pending === "google"}
              disabled={pending !== null}
            />
          )}
          <Button
            title="New here? Create an account"
            variant="secondary"
            disabled={pending !== null}
            onPress={() => router.push("/create-account")}
          />
          <Agreement />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[10], paddingTop: space[12] },
  eyebrow: { color: colors.primary, marginBottom: space[2] },
  lead: { marginTop: space[4] },
  form: { gap: space[4] },
});
