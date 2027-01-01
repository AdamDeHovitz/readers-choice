import { StyleSheet, View } from "react-native";
import type { ClubMeeting } from "@readers-choice/contract/meetings";
import { formatDate } from "@readers-choice/core/date-format";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { Text } from "@/components/text";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookCover } from "@/features/books/book-cover";
import { colors, palette, radius, space } from "@/theme";
import { MeetingStatusBadge } from "./status-badge";

/**
 * One meeting on a club's schedule, opening its screen: a date tile, its theme, and its book or
 * status, as on the website (apps/web/components/meetings/meeting-timeline.tsx).
 */
export function MeetingRow({
  bookClubId,
  meeting,
  upcoming,
}: {
  bookClubId: string;
  meeting: ClubMeeting;
  /** Upcoming meetings get the sage date tile. */
  upcoming: boolean;
}) {
  const book = meeting.selectedBook;
  const title =
    meeting.theme?.name ?? formatDate(meeting.meetingDate, "monthYear");

  return (
    <View style={styles.split}>
      <PressableLink
        href={{ pathname: "/meetings/[id]", params: { id: meeting.id } }}
        style={styles.row}
        accessibilityLabel={[
          title,
          formatDate(meeting.meetingDate, "date"),
          book ? `${book.title} by ${book.author}` : null,
        ]
          .filter(Boolean)
          .join(", ")}
      >
        <View
          style={[
            styles.tile,
            upcoming ? styles.tileUpcoming : styles.tilePast,
          ]}
        >
          <Text
            variant="caption"
            style={[styles.month, upcoming && styles.monthUpcoming]}
          >
            {formatDate(meeting.meetingDate, "shortMonth")}
          </Text>
          <Text variant="bodyBold" style={styles.day}>
            {formatDate(meeting.meetingDate, "day")}
          </Text>
        </View>
        <View style={styles.text}>
          <Text variant="bodyBold" numberOfLines={1}>
            {title}
          </Text>
          {book ? (
            <Text variant="caption" muted numberOfLines={1}>
              {book.title}{" "}
              <Text variant="caption" style={styles.author}>
                by {book.author}
              </Text>
            </Text>
          ) : (
            <MeetingStatusBadge meeting={meeting} />
          )}
        </View>
        <Icon name="chevron-forward" size={18} color={colors.mutedForeground} />
      </PressableLink>
      {book && (
        <BookHistoryLink
          bookClubId={bookClubId}
          bookId={book.id}
          label={`About ${book.title}`}
          style={styles.cover}
        >
          <BookCover coverUrl={book.coverUrl} title={book.title} size="xs" />
        </BookHistoryLink>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: "row", backgroundColor: colors.card },
  cover: {
    justifyContent: "center",
    paddingHorizontal: space[3],
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
  },
  tile: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  tileUpcoming: { backgroundColor: palette.sage[200] },
  tilePast: { backgroundColor: colors.muted },
  month: {
    fontSize: 11,
    lineHeight: 14,
    textTransform: "uppercase",
    color: colors.mutedForeground,
  },
  monthUpcoming: { color: palette.sage[800] },
  day: { fontSize: 20, lineHeight: 22 },
  text: { flex: 1, gap: space[1] },
  author: { color: palette.dark[500] },
});
