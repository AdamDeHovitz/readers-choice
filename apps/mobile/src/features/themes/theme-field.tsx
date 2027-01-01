import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { getThemeSuggestions } from "@readers-choice/contract/themes";
import { matchingThemeNames } from "@readers-choice/core/themes";
import { useOperationQuery } from "@/api/queries";
import { useRevealField } from "@/components/form-screen";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { colors, radius, space } from "@/theme";

/**
 * A meeting's theme: type a new one, or pick from the club's (unused and
 * popular first), like the website's ThemeCombobox.
 */
export function ThemeField({
  bookClubId,
  value,
  onChange,
  disabled,
}: {
  bookClubId: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  // If the names don't load, typing one still works.
  const { data: names = [] } = useOperationQuery(getThemeSuggestions, {
    bookClubId,
  });
  const [open, setOpen] = useState(false);
  const matches = open ? matchingThemeNames(names, value) : [];

  const suggesting = matches.length > 0;

  const field = useRef<ComponentRef<typeof View>>(null);
  const reveal = useRevealField();
  useEffect(() => {
    if (!suggesting) return;
    // Once the keyboard is up, and iOS has done its own scrolling for it.
    const timer = setTimeout(() => reveal(field.current), 400);
    return () => clearTimeout(timer);
  }, [suggesting, reveal]);

  return (
    <View ref={field} style={styles.field}>
      <TextField
        label="Theme"
        hint="(optional)"
        placeholder="e.g. Unreliable narrators"
        value={value}
        onChangeText={(text) => {
          onChange(text);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // Wait, so a tap on a suggestion lands before the list goes.
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        editable={!disabled}
      />
      {suggesting && (
        <View style={styles.list}>
          {matches.map((name, index) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`Use theme ${name}`}
              onPress={() => {
                onChange(name);
                setOpen(false);
              }}
              style={({ pressed }) => [
                styles.option,
                index > 0 && styles.divided,
                pressed && styles.pressed,
              ]}
            >
              <Text>{name}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2] },
  list: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  option: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: { opacity: 0.6 },
});
