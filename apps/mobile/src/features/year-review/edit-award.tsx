import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";
import {
  updateYearReviewAward,
  type YearReviewAward,
} from "@readers-choice/contract/year-review";
import { REVEALS_LABEL } from "@readers-choice/core/year-review/display";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { colors, space } from "@/theme";

/** Show or hide an award, rename it, or add a note (yearReview.updateAward). */
export function EditAward({
  bookClubId,
  year,
  award,
  onSaved,
}: {
  bookClubId: string;
  year: number;
  award: YearReviewAward;
  onSaved: () => void;
}) {
  // What the form opened with. `award` can refetch underneath it, and a
  // change another admin made since then isn't this one's to undo.
  const [opened] = useState(() => ({
    hidden: award.hidden,
    title: award.title === award.defaultTitle ? "" : award.title,
    note: award.note ?? "",
  }));
  const [shown, setShown] = useState(!opened.hidden);
  const [title, setTitle] = useState(opened.title);
  const [note, setNote] = useState(opened.note);
  const save = useOperationMutation(updateYearReviewAward);

  return (
    <Section title={award.defaultTitle} description={award.description}>
      <RowGroup>
        <View style={styles.toggle}>
          <View style={styles.toggleText}>
            <Text>Show to members</Text>
            {award.reveals && (
              <Text variant="caption" muted>
                {REVEALS_LABEL[award.reveals]}.
              </Text>
            )}
          </View>
          <Switch
            accessibilityLabel="Show to members"
            value={shown}
            onValueChange={setShown}
            disabled={save.isPending}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </RowGroup>
      <TextField
        label="Title"
        hint="(optional)"
        placeholder={award.defaultTitle}
        value={title}
        onChangeText={setTitle}
        maxLength={60}
        editable={!save.isPending}
      />
      <TextField
        label="Note"
        hint="(optional)"
        placeholder="e.g. Congratulations, and sorry about July."
        value={note}
        onChangeText={setNote}
        maxLength={280}
        editable={!save.isPending}
        multiline
      />
      {save.isError && <Alert message={save.error.message} />}
      <Button
        title="Save"
        pending={save.isPending}
        onPress={() =>
          // Only what changed, so two admins don't undo each other.
          save.mutate(
            {
              bookClubId,
              year,
              awardKey: award.key,
              ...(shown === opened.hidden && { hidden: !shown }),
              ...(title.trim() !== opened.title && { title }),
              ...(note.trim() !== opened.note && { note }),
            },
            { onSuccess: onSaved }
          )
        }
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  toggleText: { flex: 1 },
});
