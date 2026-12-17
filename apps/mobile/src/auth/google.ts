export const googleSignInAvailable = false;

export async function getGoogleIdToken(): Promise<string | null> {
  throw new Error("Google sign-in is unavailable on this platform.");
}
