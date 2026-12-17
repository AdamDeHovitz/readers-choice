import Constants from "expo-constants";

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

export const googleSignInAvailable = !!iosClientId && !Constants.expoGoConfig;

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
