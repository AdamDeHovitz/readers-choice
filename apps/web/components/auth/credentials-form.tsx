"use client";

import Link from "next/link";
import { useAction } from "@/hooks/use-action";
import {
  AuthField,
  AuthFormFooter,
  signInWithPassword,
  textField,
} from "./password-form";

interface CredentialsFormProps {
  onSwitchToRegister: () => void;
  redirectTo: string;
}

export function CredentialsForm({
  onSwitchToRegister,
  redirectTo,
}: CredentialsFormProps) {
  const { run, pending, error } = useAction(signInWithPassword, {
    refresh: false,
  });

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void run(
      {
        email: textField(form, "email"),
        password: textField(form, "password"),
      },
      redirectTo
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <AuthField
        label="Email"
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <AuthField
        label="Password"
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Enter your password"
      />
      <p className="text-right text-sm">
        <Link
          href="/forgot-password"
          className="text-primary font-bold hover:underline"
        >
          Forgot password?
        </Link>
      </p>
      <AuthFormFooter
        error={error}
        loading={pending}
        submitLabel="Sign In"
        loadingLabel="Signing in..."
        question="Don't have an account?"
        switchLabel="Register"
        onSwitch={onSwitchToRegister}
      />
    </form>
  );
}
