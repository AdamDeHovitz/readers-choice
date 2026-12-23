import * as Device from "expo-device";

/** Names this device's session, e.g. "Bob's iPhone". */
export function deviceName(): string | undefined {
  return Device.deviceName ?? Device.modelName ?? undefined;
}
