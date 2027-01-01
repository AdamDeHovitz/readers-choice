import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { suggestTheme } from "@readers-choice/contract/themes";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { space } from "@/theme";
import { ThemeFields } from "./theme-fields";

/** Suggest a theme for the club (themes.suggest): a button that opens a form. */
export function SuggestTheme({ bookClubId }: { bookClubId: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const suggest = useOperationMutation(suggestTheme);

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
      <ThemeFields
        name={name}
        pitch={pitch}
        onName={setName}
        onPitch={setPitch}
        autoFocus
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
