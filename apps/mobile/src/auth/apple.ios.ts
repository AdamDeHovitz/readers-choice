import { isRunningInExpoGo } from "expo";
import * as AppleAuthentication from "expo-apple-authentication";

/** Expo Go signs in as Expo's own app, whose codes our server can't use. */
export const appleSignInAvailable = !isRunningInExpoGo();

export interface AppleCredential {
  authorizationCode: string;
  /** Apple gives it only the first time someone signs in. */
  name?: string;
}

/** Shows Apple's sign-in sheet. Null if the person closes it. */
export async function getAppleCredential(): Promise<AppleCredential | null> {
  try {
    const { authorizationCode, fullName } =
      await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
    if (!authorizationCode) throw new Error("Apple did not return a code.");
    const name = [fullName?.givenName, fullName?.familyName]
      .filter(Boolean)
      .join(" ")
      .slice(0, 100);
    return { authorizationCode, ...(name && { name }) };
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") {
      return null;
    }
    throw error;
  }
}
