import { StyleSheet, View } from "react-native";
import type { ClubMeeting } from "@readers-choice/contract/meetings";
import { formatDate } from "@readers-choice/core/date-format";
import {
  adminTodo,
  getMeetingPhase,
  MEETING_PHASE_LABELS,
} from "@readers-choice/core/meeting-schedule";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { Text } from "@/components/text";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookCover } from "@/features/books/book-cover";
import { useLargeText } from "@/lib/use-large-text";
import { colors, palette, radius, space } from "@/theme";
import { MeetingStatusBadge } from "./status-badge";

/** As far as the date grows with the text size before it outgrows its tile. */
const TILE_TEXT_SCALE = 1.5;

/**
 * One meeting on a club's schedule, opening its screen: a date tile, its theme, and its book or
 * status, as on the website (apps/web/components/meetings/meeting-timeline.tsx).
 */
export function MeetingRow({
  bookClubId,
  meeting,
  upcoming,
  canManage,
}: {
  bookClubId: string;
  meeting: ClubMeeting;
  /** Upcoming meetings get the sage date tile. */
  upcoming: boolean;
  /** Admins see which meetings wait for them. */
  canManage: boolean;
}) {
  const largeText = useLargeText();
  const book = meeting.selectedBook;
  const todo = canManage ? adminTodo(meeting) : null;
  const title =
    meeting.theme?.name ?? formatDate(meeting.meetingDate, "monthYear");

  // One line of large text holds a word or two.
  const lines = largeText ? 3 : 1;

  return (
    <View style={styles.split}>
      <PressableLink
        href={{ pathname: "/meetings/[id]", params: { id: meeting.id } }}
        style={styles.row}
        accessibilityLabel={[
          title,
          formatDate(meeting.meetingDate, "date"),
          book
            ? `${book.title} by ${book.author}`
            : (todo ?? MEETING_PHASE_LABELS[getMeetingPhase(meeting)]),
        ].join(", ")}
      >
        <View
          style={[
            styles.tile,
            upcoming ? styles.tileUpcoming : styles.tilePast,
          ]}
        >
          <Text
            variant="caption"
            maxFontSizeMultiplier={TILE_TEXT_SCALE}
            style={[styles.month, upcoming && styles.monthUpcoming]}
          >
            {formatDate(meeting.meetingDate, "shortMonth")}
          </Text>
          <Text
            variant="bodyBold"
            maxFontSizeMultiplier={TILE_TEXT_SCALE}
            style={styles.day}
          >
            {formatDate(meeting.meetingDate, "day")}
          </Text>
        </View>
        <View style={styles.text}>
          <Text variant="bodyBold" numberOfLines={lines}>
            {title}
          </Text>
          {book ? (
            <Text variant="caption" muted numberOfLines={lines}>
              {book.title} by {book.author}
            </Text>
          ) : (
            <MeetingStatusBadge meeting={meeting} todo={todo} />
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
});
