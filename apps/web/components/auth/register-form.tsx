"use client";

import { useAction } from "@/hooks/use-action";
import { AuthField, AuthFormFooter, signUp, textField } from "./password-form";

interface RegisterFormProps {
  onSwitchToLogin: () => void;
  redirectTo: string;
}

export function RegisterForm({
  onSwitchToLogin,
  redirectTo,
}: RegisterFormProps) {
  const { run, pending, error } = useAction(signUp, {
    refresh: false,
  });

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(
      {
        name: textField(form, "name"),
        email: textField(form, "email"),
        password: textField(form, "password"),
      },
      redirectTo
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <AuthField
        label="Name"
        id="name"
        name="name"
        autoComplete="name"
        placeholder="Your name"
      />
      <AuthField
        label="Email"
        id="register-email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <AuthField
        label="Password"
        id="register-password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        placeholder="At least 8 characters"
      />
      <AuthFormFooter
        error={error}
        loading={pending}
        submitLabel="Create Account"
        loadingLabel="Creating account..."
        question="Already have an account?"
        switchLabel="Sign in"
        onSwitch={onSwitchToLogin}
      />
    </form>
  );
}
