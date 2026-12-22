import { StyleSheet, View } from "react-native";
import { NOMINATION_NOTE_MAX_LENGTH } from "@readers-choice/core/nomination-note";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { space } from "@/theme";

/** A nominator's note on their book, with how much room is left. */
export function NoteField({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <View style={styles.field}>
      <TextField
        label="Note"
        hint="(optional)"
        placeholder="Why this book? Check the meeting details for anything to include."
        value={value}
        onChangeText={onChange}
        maxLength={NOMINATION_NOTE_MAX_LENGTH}
        editable={!disabled}
        multiline
      />
      <Text variant="caption" muted style={styles.count}>
        {value.length}/{NOMINATION_NOTE_MAX_LENGTH}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[1] },
  count: { textAlign: "right" },
});
