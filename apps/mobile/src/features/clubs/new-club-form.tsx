import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { createClub } from "@readers-choice/contract/clubs";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { space } from "@/theme";

/** Create a club (clubs.create), like the website's CreateBookClubDialog. */
export function NewClubForm({
  onCreated,
}: {
  onCreated: (bookClubId: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useOperationMutation(createClub);

  return (
    <View style={styles.form}>
      <View style={styles.heading}>
        <Text variant="title" accessibilityRole="header">
          New club
        </Text>
        <Text muted>You&apos;ll be its admin.</Text>
      </View>
      <TextField
        label="Name"
        placeholder="e.g. Sunday Morning Book Club"
        value={name}
        onChangeText={setName}
        editable={!create.isPending}
      />
      <TextField
        label="Description"
        hint="(optional)"
        placeholder="What you read, and when you meet"
        value={description}
        onChangeText={setDescription}
        editable={!create.isPending}
        multiline
      />
      {create.isError && <Alert message={create.error.message} />}
      <Button
        title="Create club"
        disabled={!name.trim()}
        pending={create.isPending}
        onPress={() =>
          create.mutate(
            { name, description },
            { onSuccess: ({ bookClubId }) => onCreated(bookClubId) }
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space[5] },
  heading: { gap: space[1] },
});
