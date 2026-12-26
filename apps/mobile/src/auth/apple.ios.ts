import { isRunningInExpoGo } from "expo";
import * as SecureStore from "expo-secure-store";
import * as AppleAuthentication from "expo-apple-authentication";

/** Expo Go signs in as Expo's own app, whose codes our server can't use. */
export const appleSignInAvailable = !isRunningInExpoGo();

export interface AppleCredential {
  authorizationCode: string;
  /** Apple gives it only the first time someone signs in. */
  name?: string;
}

const NAME_KEY = "apple-sign-in-name";

/**
 * Apple gives the name only once, even if the sign-in then fails on its way
 * to our server. So keep it until `forgetAppleName`, for the next try.
 */
async function rememberName(user: string, name: string) {
  try {
    if (name) {
      await SecureStore.setItemAsync(NAME_KEY, JSON.stringify({ user, name }));
      return name;
    }
    const saved = await SecureStore.getItemAsync(NAME_KEY);
    const kept = saved ? JSON.parse(saved) : null;
    return kept?.user === user ? (kept.name as string) : "";
  } catch (error) {
    console.warn("Couldn't keep the name from Apple:", error);
    return name;
  }
}

/** Call once our server has the name. */
export async function forgetAppleName(): Promise<void> {
  await SecureStore.deleteItemAsync(NAME_KEY).catch((error: unknown) => {
    console.warn("Couldn't clear the name from Apple:", error);
  });
}

/** Shows Apple's sign-in sheet. Null if the person closes it. */
export async function getAppleCredential(): Promise<AppleCredential | null> {
  try {
    const { authorizationCode, fullName, user } =
      await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
    if (!authorizationCode) throw new Error("Apple did not return a code.");
    const given = [fullName?.givenName, fullName?.familyName]
      .filter(Boolean)
      .join(" ")
      .slice(0, 100);
    const name = await rememberName(user, given);
    return { authorizationCode, ...(name && { name }) };
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") {
      return null;
    }
    throw error;
  }
}
