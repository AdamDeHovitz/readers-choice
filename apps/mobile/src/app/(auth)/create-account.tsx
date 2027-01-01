import { useRef, useState } from "react";
import { register } from "@readers-choice/contract/auth";
import { MIN_PASSWORD_LENGTH } from "@readers-choice/core/credentials";
import { sessions } from "@/auth";
import { deviceName } from "@/auth/device-name";
import { Agreement } from "@/components/agreement";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { FormScreen } from "@/components/form-screen";
import { Text } from "@/components/text";
import { TextField, type TextFieldRef } from "@/components/text-field";
import { usePendingInvite } from "@/features/invites/use-pending-invite";

/** On success the root layout swaps to the signed-in screens. */
export default function CreateAccount() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const emailField = useRef<TextFieldRef>(null);
  const passwordField = useRef<TextFieldRef>(null);
  const invite = usePendingInvite();

  async function submit() {
    if (submitting.current) return;
    const input = { name, email, password, deviceName: deviceName() };
    const checked = register.safeParse(input);
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? "Check your details");
      return;
    }
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await sessions.register(input);
      if (!result.success) {
        setError(
          // The answer can get lost after the account was made.
          result.code === "unavailable"
            ? `${result.error} If trying again doesn't work, your account may already exist: go back and sign in.`
            : result.error
        );
      }
    } catch {
      // The account exists; the keychain didn't save the sign-in.
      setError(
        "Your account was created, but signing in failed. Go back and sign in."
      );
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <FormScreen>
      <Text muted>
        {invite
          ? "Then you can join the club you're invited to."
          : "Your name is what other members see."}
      </Text>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailField.current?.focus()}
      />
      <TextField
        ref={emailField}
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordField.current?.focus()}
      />
      <TextField
        ref={passwordField}
        label="Password"
        hint={`(at least ${MIN_PASSWORD_LENGTH} characters)`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {error && <Alert message={error} />}
      <Button
        title="Create account"
        onPress={() => void submit()}
        pending={pending}
        disabled={!name.trim() || !email.trim() || !password}
      />
      <Agreement />
    </FormScreen>
  );
}
