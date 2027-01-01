import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { forgotPassword } from "@readers-choice/contract/auth";
import { requestPasswordReset } from "@/auth/forgot-password";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { FormScreen } from "@/components/form-screen";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";

/** The link it sends opens the website, where they choose the new password. */
export default function ForgotPassword() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    const checked = forgotPassword.safeParse({ email });
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? "Check your email address");
      return;
    }
    submitting.current = true;
    setPending(true);
    setError(null);
    const result = await requestPasswordReset(checked.data);
    if (result.success) setSentTo(checked.data.email);
    else setError(result.error);
    submitting.current = false;
    setPending(false);
  }

  if (sentTo) {
    return (
      <FormScreen>
        <Text accessibilityLiveRegion="polite">
          If there&apos;s an account for {sentTo}, we&apos;ve emailed it a link.
          It works for an hour. Check your spam folder if you don&apos;t see it.
        </Text>
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Text muted>We&apos;ll email you a link to choose a new one.</Text>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {error && <Alert message={error} />}
      <Button
        title="Email me a link"
        onPress={() => void submit()}
        pending={pending}
        disabled={!email.trim()}
      />
    </FormScreen>
  );
}
