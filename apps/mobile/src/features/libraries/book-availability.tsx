import * as Linking from "expo-linking";
import { Pressable, StyleSheet, View } from "react-native";
import {
  describeAvailability,
  FORMAT_LABEL,
  type FormatAvailability,
  type LibraryAvailability,
} from "@readers-choice/core/libraries/overdrive";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { LinkRow } from "@/components/link-row";
import { QueryStatus } from "@/components/query-status";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { colors, space } from "@/theme";
import { FORMAT_ICON } from "./availability-line";
import { useAvailability } from "./use-availability";

/** Where to borrow a nominated book, library by library. Links open Libby. */
export function BookAvailability({
  meetingId,
  bookOptionId,
}: {
  meetingId: string;
  bookOptionId: string;
}) {
  const { mine, hasLibraries, lookup, at } = useAvailability(meetingId);
  if (hasLibraries === undefined) {
    return <QueryStatus query={mine} loading="Loading your libraries…" />;
  }
  if (!hasLibraries) return <ChooseLibraries />;
  return (
    <Section
      title="At your libraries"
      description="Ebooks and audiobooks on Libby. Waits are Libby's estimates."
    >
      <QueryStatus query={lookup} loading="Checking your libraries…" />
      {at(bookOptionId)?.map((result) => (
        <AtLibrary key={result.library.key} result={result} />
      ))}
      <LinkRow
        href="/libraries"
        icon="library-outline"
        label="Manage libraries"
      />
    </Section>
  );
}

/** For members with no libraries yet. */
export function ChooseLibraries() {
  return (
    <LinkRow
      href="/libraries"
      icon="library-outline"
      label="See library waits"
      detail="Add your libraries to see how soon you could borrow each book"
    />
  );
}

function AtLibrary({ result }: { result: LibraryAvailability }) {
  return (
    <View style={styles.library}>
      <Text variant="bodyBold">{result.library.name}</Text>
      <RowGroup>
        {result.formats.length > 0 ? (
          result.formats.map((format) => (
            <FormatRow
              key={format.format}
              format={format}
              libraryName={result.library.name}
            />
          ))
        ) : (
          <ActionRow
            label={`${result.checked ? "Not found." : "Couldn't check."} Search the catalog`}
            external
            onPress={() => void Linking.openURL(result.searchUrl)}
          />
        )}
      </RowGroup>
    </View>
  );
}

function FormatRow({
  format,
  libraryName,
}: {
  format: FormatAvailability;
  libraryName: string;
}) {
  const largeText = useLargeText();
  const available = format.status === "available";
  const status = describeAvailability(format);
  const label = FORMAT_LABEL[format.format];
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} at ${libraryName}, ${status}`}
      onPress={() => void Linking.openURL(format.url)}
      style={({ pressed }) => [styles.format, pressed && styles.pressed]}
    >
      <Icon name={FORMAT_ICON[format.format]} color={colors.mutedForeground} />
      <View style={[styles.status, largeText && styles.stacked]}>
        <Text style={!largeText && styles.label}>{label}</Text>
        {/* In a View, since a Badge aligns itself to the top. */}
        <View>
          <Badge
            label={status[0].toUpperCase() + status.slice(1)}
            variant={available ? "active" : "default"}
          />
        </View>
      </View>
      <Icon name="open-outline" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  library: { gap: space[2] },
  format: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: 48,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  status: { flex: 1, flexDirection: "row", alignItems: "center" },
  stacked: { flexDirection: "column", alignItems: "flex-start" },
  pressed: { backgroundColor: colors.muted },
  label: { flex: 1 },
});
