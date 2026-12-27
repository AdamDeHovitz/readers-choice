import * as SecureStore from "expo-secure-store";

/** Whether the reader said "Not now", which hides the offer for good. */
const KEY = "readers-choice.notification-offer-dismissed";

export const offerDismissal = {
  load: async () => (await SecureStore.getItemAsync(KEY)) !== null,
  save: () => SecureStore.setItemAsync(KEY, "1"),
};
