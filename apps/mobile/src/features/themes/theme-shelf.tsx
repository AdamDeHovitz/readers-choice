import { StyleSheet, View } from "react-native";
import type { ClubTheme } from "@readers-choice/contract/themes";
import { formatDate } from "@readers-choice/core/date-format";
import type { ShelfEntry } from "@readers-choice/core/themes";
import { Icon } from "@/components/icon";
import { Text } from "@/components/text";
import { BookCover } from "@/features/books/book-cover";
import { colors, palette, radius, space } from "@/theme";

type ShelfMeeting = ClubTheme["meetings"][number];

/**
 * The club's reading history through its themes: one cover per meeting,
 * labelled with the theme, newest first.
 */
export function ThemeShelf({
  entries,
}: {
  entries: ShelfEntry<ShelfMeeting>[];
}) {
  return (
    <View style={styles.shelf}>
      {entries.map(({ theme, meeting }) => (
        <View key={meeting.id} style={styles.slot} accessible>
          {meeting.book ? (
            <BookCover
              coverUrl={meeting.book.coverUrl}
              title={meeting.book.title}
              size="fill"
            />
          ) : (
            <View style={[styles.empty, !meeting.isFinalized && styles.coming]}>
              <Icon
                name={meeting.isFinalized ? "ban-outline" : "calendar-outline"}
                size={24}
                color={
                  meeting.isFinalized
                    ? colors.mutedForeground
                    : palette.sage[800]
                }
              />
            </View>
          )}
          <Text variant="bodyBold" numberOfLines={2} style={styles.theme}>
            {theme.name}
          </Text>
          <Text variant="caption" muted numberOfLines={1} style={styles.small}>
            {meeting.book?.title ??
              (meeting.isFinalized ? "No book recorded" : "Coming up")}
          </Text>
          <Text variant="caption" style={[styles.small, styles.date]}>
            {formatDate(meeting.meetingDate, "shortMonthYear")}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Three to a row: each slot is a third, and its padding makes the gutters.
  shelf: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -space[1],
    rowGap: space[5],
  },
  slot: { width: "33.333%", paddingHorizontal: space[1] },
  empty: {
    width: "100%",
    aspectRatio: 2 / 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: radius.sm / 2,
  },
  coming: {
    borderColor: palette.sage[600],
    backgroundColor: palette.sage[100],
  },
  theme: { marginTop: space[2], fontSize: 14, lineHeight: 18 },
  small: { fontSize: 12, lineHeight: 16 },
  date: { color: colors.mutedForeground },
});
