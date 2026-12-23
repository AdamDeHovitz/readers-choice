import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  getMyLibraries,
  saveMyLibraries,
  searchLibraries,
} from "@readers-choice/contract/libraries";
import {
  MAX_LIBRARIES,
  type Library,
} from "@readers-choice/core/libraries/overdrive";
import { useOperationMutation, useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { EmptyState } from "@/components/empty-state";
import { FormScreen } from "@/components/form-screen";
import { IconButton } from "@/components/icon-button";
import { QueryStatus } from "@/components/query-status";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { useDebounced } from "@/lib/use-debounced";
import { space } from "@/theme";

/** Shorter searches match too much to be useful. */
const MIN_LENGTH = 2;

/** The libraries the member borrows from. Every change saves itself. */
export function LibraryPicker() {
  const mine = useOperationQuery(getMyLibraries, {});
  const save = useOperationMutation(saveMyLibraries);
  const libraries = mine.data?.libraries;
  const saveKeys = (next: readonly Library[]) =>
    save.mutate({ keys: next.map((library) => library.key) });

  return (
    <FormScreen>
      <Text muted>
        While you vote, each book shows how long the wait is on Libby at your
        libraries. No library card needed.
      </Text>
      <QueryStatus query={mine} loading="Loading your libraries…" />
      {save.isError && <Alert message={save.error.message} />}
      {libraries && (
        <>
          <Section title="Your libraries">
            {libraries.length > 0 ? (
              <RowGroup>
                {libraries.map((library) => (
                  <LibraryRow
                    key={library.key}
                    name={library.name}
                    icon="remove-circle-outline"
                    label={`Remove ${library.name}`}
                    disabled={save.isPending}
                    onPress={() =>
                      saveKeys(libraries.filter((l) => l.key !== library.key))
                    }
                  />
                ))}
              </RowGroup>
            ) : (
              <EmptyState
                title="No libraries yet"
                description="Search below to add one."
              />
            )}
          </Section>
          {libraries.length < MAX_LIBRARIES ? (
            <AddLibrary
              added={libraries}
              saving={save.isPending}
              onAdd={(library) => saveKeys([...libraries, library])}
            />
          ) : (
            <Text variant="caption" muted>
              You can add up to {MAX_LIBRARIES} libraries. Remove one to add
              another.
            </Text>
          )}
        </>
      )}
    </FormScreen>
  );
}

/** Search Libby's directory (libraries.search). */
function AddLibrary({
  added,
  saving,
  onAdd,
}: {
  added: readonly Library[];
  saving: boolean;
  onAdd: (library: Library) => void;
}) {
  const [text, setText] = useState("");
  const typed = text.trim();
  const query = useDebounced(typed);
  const active = typed.length >= MIN_LENGTH;
  const search = useOperationQuery(
    searchLibraries,
    { query },
    { enabled: query.length >= MIN_LENGTH, keepPrevious: true }
  );
  const settled = query === typed && !search.isFetching;
  const found = active ? (search.data?.libraries ?? []) : [];

  return (
    <View style={styles.search}>
      <TextField
        label="Add a library"
        placeholder="Library name, city or ZIP code"
        value={text}
        onChangeText={setText}
        autoCorrect={false}
        maxLength={100}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      {active && search.isError && settled && (
        <Alert message={search.error.message} />
      )}
      {active && !settled && found.length === 0 && (
        <Text muted>Searching…</Text>
      )}
      {active && settled && search.isSuccess && found.length === 0 && (
        <Text muted>No libraries found. Try a city or ZIP code.</Text>
      )}
      {found.length > 0 && (
        <RowGroup>
          {found.map((library) => {
            const has = added.some(({ key }) => key === library.key);
            return (
              <LibraryRow
                key={library.key}
                name={library.name}
                detail={[library.type, library.location]
                  .filter(Boolean)
                  .join(" · ")}
                icon={has ? "checkmark-circle" : "add-circle"}
                label={has ? `${library.name}, added` : `Add ${library.name}`}
                disabled={has || saving}
                onPress={() => onAdd(library)}
              />
            );
          })}
        </RowGroup>
      )}
    </View>
  );
}

function LibraryRow({
  name,
  detail,
  icon,
  label,
  disabled,
  onPress,
}: {
  name: string;
  detail?: string;
  /** The button at the end of the row. */
  icon: "add-circle" | "checkmark-circle" | "remove-circle-outline";
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text>{name}</Text>
        {detail && (
          <Text variant="caption" muted>
            {detail}
          </Text>
        )}
      </View>
      <IconButton
        name={icon}
        label={label}
        disabled={disabled}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { gap: space[3] },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    minHeight: 52,
    paddingLeft: space[4],
    paddingRight: space[1],
    paddingVertical: space[1],
  },
  text: { flex: 1 },
});
