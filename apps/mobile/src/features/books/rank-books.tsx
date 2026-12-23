import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { IconButton } from "@/components/icon-button";
import { RowGroup } from "@/components/row-group";
import { SortableList } from "@/components/sortable-list";
import { Text } from "@/components/text";
import { useLargeText } from "@/lib/use-large-text";
import { colors, radius, space } from "@/theme";

/** Fits a two-line title and an author, at the default text size. */
const ROW_HEIGHT = 76;
/** And a line under them, which wraps to a second when text is large. */
const TALL_ROW_HEIGHT = 96;
const TALL_ROW_HEIGHT_WRAPPED = 120;

/**
 * Books in order, favorite first, to drag; and the rest underneath, to add.
 * A meeting's ranked ballot and a member's year ranking both use it.
 */
export function RankBooks<Item extends { id: string }>({
  ranked,
  others,
  othersTitle,
  titleOf,
  removeLabel,
  renderBook,
  tall = false,
  onChange,
}: {
  ranked: readonly Item[];
  others: readonly Item[];
  /** Over the rest, e.g. "Didn't read". */
  othersTitle: string;
  titleOf: (item: Item) => string;
  /** For VoiceOver, e.g. "Take Dune off your ranking". */
  removeLabel: (title: string) => string;
  /** The book, with `action` at the end of its row. */
  renderBook: (item: Item, action: ReactNode) => ReactNode;
  /** Ranked books have a line under the author. */
  tall?: boolean;
  /** The new order's ids, favorite first. */
  onChange: (ids: string[]) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const largeText = useLargeText();
  const tallHeight = largeText ? TALL_ROW_HEIGHT_WRAPPED : TALL_ROW_HEIGHT;
  const ids = ranked.map((item) => item.id);

  return (
    <>
      {ranked.length > 0 && (
        <View style={styles.group}>
          <SortableList
            items={ranked}
            rowHeight={
              (tall ? tallHeight : ROW_HEIGHT) * Math.max(fontScale, 1)
            }
            itemLabel={titleOf}
            onReorder={onChange}
            renderItem={(item, index) => (
              <View style={styles.row}>
                <Text variant="heading" style={styles.rank}>
                  {index + 1}
                </Text>
                <View style={styles.fill}>
                  {renderBook(
                    item,
                    <IconButton
                      name="remove-circle-outline"
                      label={removeLabel(titleOf(item))}
                      onPress={() =>
                        onChange(ids.filter((id) => id !== item.id))
                      }
                    />
                  )}
                </View>
              </View>
            )}
          />
        </View>
      )}
      {others.length > 0 && (
        <View style={styles.others}>
          {ranked.length > 0 && <Text variant="bodyBold">{othersTitle}</Text>}
          <RowGroup>
            {others.map((item) => (
              <View key={item.id}>
                {renderBook(
                  item,
                  <IconButton
                    name="add-circle"
                    label={`Rank ${titleOf(item)}`}
                    onPress={() => onChange([...ids, item.id])}
                  />
                )}
              </View>
            ))}
          </RowGroup>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  group: {
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  row: { flexDirection: "row", alignItems: "center" },
  rank: { width: 40, paddingLeft: space[3], textAlign: "center" },
  fill: { flex: 1 },
  others: { gap: space[2], marginTop: space[2] },
});
