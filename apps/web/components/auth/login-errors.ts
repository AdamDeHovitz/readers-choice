const MESSAGES: Record<string, string> = {
  apple_email:
    "Apple didn't share an email address for you. Try another way to sign in.",
  apple_linked:
    "That email is already linked to a different Apple account. Sign in with that one, or another way.",
};

/** The login page's message for `?error=`, from us or from NextAuth. */
export function loginErrorMessage(
  error: string | string[] | undefined
): string | null {
  if (!error) return null;
  const code = String(error);
  return Object.hasOwn(MESSAGES, code)
    ? MESSAGES[code]
    : "Signing in didn't work. Please try again.";
}
