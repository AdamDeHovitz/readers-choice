import { useWindowDimensions } from "react-native";

/** Whether the reader's text is big enough that side-by-side text won't fit. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale > 1.3;
}
