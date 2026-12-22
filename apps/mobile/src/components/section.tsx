import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { space } from "@/theme";
import { Text } from "./text";

/** A titled part of a screen, like the website's `Section`. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {description && (
          <Text variant="caption" muted>
            {description}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: space[3] } });
