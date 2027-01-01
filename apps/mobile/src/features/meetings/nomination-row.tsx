import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import type { Meeting, Nomination } from "@readers-choice/contract/meetings";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/icon-button";
import { PressableLink } from "@/components/pressable-link";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookLine } from "@/features/books/book-line";
import {
  AvailabilityLine,
  type Availability,
} from "@/features/libraries/availability-line";
import { colors, space } from "@/theme";

/** A nominated book. Tapping it opens its sheet: description, note, edits. */
export function NominationRow({
  meetingId,
  nomination,
  detail = nomination.nominationNote,
  availability,
  trailing,
  action,
}: {
  meetingId: string;
  nomination: Nomination;
  /** A line under the author; the nominator's note by default. */
  detail?: string | null;
  /** The member's libraries, summed up, while voting. */
  availability?: Availability | null;
  /** Instead of the chevron. */
  trailing?: ReactNode;
  /** A control beside the row, with its own tap target. */
  action?: ReactNode;
}) {
  const { book } = nomination;
  return (
    <View style={styles.row}>
      <PressableLink
        href={{
          pathname: "/meetings/[id]/books/[bookOptionId]",
          params: { id: meetingId, bookOptionId: nomination.id },
        }}
        accessibilityLabel={[
          `${book.title} by ${book.author}`,
          detail,
          availability?.headline,
          availability?.detail,
        ]
          .filter(Boolean)
          .join(", ")}
        accessibilityHint="Shows the description"
        style={styles.book}
      >
        <BookLine
          book={book}
          detail={detail}
          extra={availability && <AvailabilityLine {...availability} />}
          trailing={
            trailing ??
            (!action && (
              <Icon
                name="chevron-forward"
                size={18}
                color={colors.mutedForeground}
              />
            ))
          }
        />
      </PressableLink>
      {action}
    </View>
  );
}

/**
 * A book from a vote that's over. Tapping it opens its history in the club,
 * and an admin's pencil opens the sheet, to edit its details.
 */
export function PastNominationRow({
  meeting,
  nomination,
}: {
  meeting: Meeting;
  nomination: Nomination;
}) {
  const router = useRouter();
  const { book, nominationNote } = nomination;
  return (
    <View style={styles.row}>
      <BookHistoryLink
        bookClubId={meeting.club.id}
        bookId={book.id}
        label={[`${book.title} by ${book.author}`, nominationNote]
          .filter(Boolean)
          .join(", ")}
        style={styles.book}
      >
        <BookLine
          book={book}
          detail={nominationNote}
          trailing={
            <Icon
              name="chevron-forward"
              size={18}
              color={colors.mutedForeground}
            />
          }
        />
      </BookHistoryLink>
      {meeting.canManage && (
        <IconButton
          name="create-outline"
          label={`Edit ${book.title}`}
          onPress={() =>
            router.push({
              pathname: "/meetings/[id]/books/[bookOptionId]",
              params: { id: meeting.id, bookOptionId: nomination.id },
            })
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  book: { flex: 1, padding: space[3] },
});
