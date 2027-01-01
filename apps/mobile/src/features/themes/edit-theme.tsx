import { useState } from "react";
import { editTheme, type ClubTheme } from "@readers-choice/contract/themes";
import {
  answersLostByRenaming,
  renamingWarning,
} from "@readers-choice/core/themes";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { ThemeFields } from "./theme-fields";

/** Reword a theme the member suggested (themes.edit). */
export function EditTheme({
  theme,
  onSaved,
}: {
  theme: ClubTheme;
  onSaved: () => void;
}) {
  const [name, setName] = useState(theme.name);
  const [pitch, setPitch] = useState(theme.pitch ?? "");
  const save = useOperationMutation(editTheme);
  const lost = answersLostByRenaming(theme, name);

  return (
    <Section title="Edit theme">
      <ThemeFields
        name={name}
        pitch={pitch}
        onName={setName}
        onPitch={setPitch}
      />
      {lost > 0 && (
        <Text variant="caption" accessibilityLiveRegion="polite">
          {renamingWarning(lost)}
        </Text>
      )}
      {save.isError && <Alert message={save.error.message} />}
      <Button
        title="Save"
        pending={save.isPending}
        disabled={!name.trim()}
        onPress={() =>
          save.mutate(
            { themeId: theme.id, name, pitch },
            { onSuccess: onSaved }
          )
        }
      />
    </Section>
  );
}
