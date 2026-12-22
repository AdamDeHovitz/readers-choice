import { StyleSheet, View } from "react-native";
import type { ClubMeeting } from "@readers-choice/contract/meetings";
import type { Book } from "@readers-choice/contract/schemas";
import { formatDate } from "@readers-choice/core/date-format";
import { descriptionToPlainText } from "@readers-choice/core/sanitize-description";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { BookHeading } from "@/features/books/book-heading";
import { colors, fontFamily, palette, radius, space } from "@/theme";

/**
 * The club's featured book: the next one to read, or the last one read
 * (pickFeaturedMeeting), as on the website's club home.
 */
export function FeaturedBook({
  meeting,
  book,
  label,
}: {
  meeting: ClubMeeting;
  book: Book;
  label: "Upcoming" | "Previous Book";
}) {
  const description = descriptionToPlainText(book.description);

  return (
    <Section
      title={label === "Upcoming" ? "Reading now" : "Last read"}
      description={[
        formatDate(meeting.meetingDate, "date"),
        meeting.theme?.name,
      ]
        .filter(Boolean)
        .join(" · ")}
    >
      <View style={styles.card}>
        <BookHeading book={book} />
        {description !== "" && (
          <View style={styles.description}>
            <Text variant="caption" style={styles.descriptionText}>
              {description}
            </Text>
          </View>
        )}
        {meeting.details && (
          <View style={styles.details}>
            <Text variant="caption" style={styles.detailsTitle}>
              From the host
            </Text>
            <Text variant="caption">{meeting.details}</Text>
          </View>
        )}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space[4],
  },
  description: {
    backgroundColor: palette.rust[600],
    borderRadius: radius.md,
    padding: space[4],
  },
  descriptionText: { color: palette.cream[50], lineHeight: 22 },
  details: {
    gap: space[1],
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    padding: space[3],
  },
  detailsTitle: { fontFamily: fontFamily.bodyBold },
});
