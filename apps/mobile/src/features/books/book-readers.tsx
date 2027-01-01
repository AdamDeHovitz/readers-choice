import { StyleSheet, View } from "react-native";
import type { BookReader } from "@readers-choice/contract/schemas";
import { averageRankLabel } from "@readers-choice/core/book-history";
import { Avatar } from "@/components/avatar";
import { PlaceMark } from "@/components/place-mark";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { space } from "@/theme";

/** Where each member put a book in their ranking of a year's books. */
export function BookReaders({
  year,
  readers,
}: {
  year: number;
  readers: BookReader[];
}) {
  return (
    <Section
      title={`${year} rankings`}
      description={averageRankLabel(readers) ?? undefined}
    >
      <RowGroup>
        {readers.map((reader) => (
          <View key={reader.userId} style={styles.row}>
            <Avatar person={reader} />
            <Text variant="bodyBold" style={styles.name}>
              {reader.name}
            </Text>
            <PlaceMark place={reader.rank} />
          </View>
        ))}
      </RowGroup>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
  },
  name: { flex: 1 },
});
