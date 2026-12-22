import { isRunningInExpoGo } from "expo";

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

/**
 * Expo Go lacks the native Google module, so only our own builds offer it.
 * Don't detect Expo Go with `Constants.expoGoConfig`: in store builds without
 * expo-updates it returns the app config, not null, which hid the button.
 */
export const googleSignInAvailable = !!iosClientId && !isRunningInExpoGo();

export async function getGoogleIdToken(): Promise<string | null> {
  const { GoogleSignin } = await import(
    "@react-native-google-signin/google-signin"
  );
  GoogleSignin.configure({ iosClientId });
  const response = await GoogleSignin.signIn();
  if (response.type === "cancelled") return null;
  if (!response.data.idToken)
    throw new Error("Google did not return an ID token.");
  return response.data.idToken;
}
