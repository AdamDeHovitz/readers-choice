import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { suggestTheme } from "@readers-choice/contract/themes";
import {
  THEME_PITCH_COUNTER_AT,
  THEME_PITCH_MAX_LENGTH,
} from "@readers-choice/core/themes";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { space } from "@/theme";

/** Suggest a theme for the club (themes.suggest): a button that opens a form. */
export function SuggestTheme({ bookClubId }: { bookClubId: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const suggest = useOperationMutation(suggestTheme);

  const remaining = THEME_PITCH_MAX_LENGTH - pitch.length;

  function close() {
    setOpen(false);
    setName("");
    setPitch("");
    suggest.reset();
  }

  if (!open) {
    return <Button title="Suggest a theme" onPress={() => setOpen(true)} />;
  }

  return (
    <View style={styles.form}>
      <TextField
        label="Theme"
        placeholder="e.g. Unreliable narrators"
        value={name}
        onChangeText={setName}
        autoFocus
      />
      <TextField
        label="Your pitch"
        hint={
          remaining <= THEME_PITCH_COUNTER_AT
            ? `${remaining} left`
            : "(optional)"
        }
        placeholder="Why should the club read this? Name a book or two that would fit."
        value={pitch}
        onChangeText={setPitch}
        maxLength={THEME_PITCH_MAX_LENGTH}
        multiline
      />
      {suggest.isError && <Alert message={suggest.error.message} />}
      <Button
        title="Suggest theme"
        onPress={() =>
          suggest.mutate({ bookClubId, name, pitch }, { onSuccess: close })
        }
        pending={suggest.isPending}
        disabled={!name.trim()}
      />
      <Button
        title="Cancel"
        variant="secondary"
        onPress={close}
        disabled={suggest.isPending}
      />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space[3] } });
