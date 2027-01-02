import { StyleSheet, View } from "react-native";
import type { ClubMeeting } from "@readers-choice/contract/meetings";
import { nothingScheduled } from "@readers-choice/core/club-setup";
import { formatDate } from "@readers-choice/core/date-format";
import { upNextDeadline } from "@readers-choice/core/meeting-schedule";
import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { BookHeadingLink } from "@/features/books/book-history-link";
import { fontFamily, palette, radius, space } from "@/theme";
import { MeetingStatusBadge } from "./status-badge";

/**
 * The club home's bold block: the next meeting, with its book once there is
 * one, or what it needs from the reader until then, as on the website
 * (apps/web/components/book-clubs/up-next-card.tsx).
 * `action` is the button underneath.
 */
export function UpNextCard({
  bookClubId,
  meeting,
  hasMeetings,
  canManage,
  action,
}: {
  bookClubId: string;
  meeting: ClubMeeting | null;
  /** Whether the club has any meetings, past ones included. */
  hasMeetings: boolean;
  /** Admins are told what the meeting needs from them. */
  canManage: boolean;
  action?: React.ReactNode;
}) {
  const deadline = meeting && upNextDeadline(meeting, canManage);
  const book = meeting?.selectedBook;
  const nothing = nothingScheduled(hasMeetings);
  return (
    <View style={styles.card}>
      <View style={styles.eyebrowRow}>
        <Text variant="eyebrow" style={[styles.soft, styles.eyebrow]}>
          Up next
        </Text>
        {/* A book says it's settled better than "Finalized" does. */}
        {meeting && !book && <MeetingStatusBadge meeting={meeting} inverted />}
      </View>
      {book ? (
        <BookHeadingLink bookClubId={bookClubId} book={book} inverted />
      ) : (
        <Text variant="title" style={styles.title} accessibilityRole="header">
          {meeting ? (meeting.theme?.name ?? "Next meeting") : nothing.title}
        </Text>
      )}
      {meeting ? (
        <View style={styles.facts}>
          <Fact icon="calendar-outline">
            {formatDate(meeting.meetingDate, "meeting")}
          </Fact>
          {book && meeting.theme && (
            <Fact icon="sparkles-outline">{meeting.theme.name}</Fact>
          )}
          {deadline && (
            <Fact icon="time-outline">
              {deadline.at
                ? `${deadline.label} ${formatDate(deadline.at, "deadline")}`
                : deadline.label}
            </Fact>
          )}
        </View>
      ) : (
        <Text variant="caption" style={styles.soft}>
          {nothing.description}
        </Text>
      )}
      {meeting?.details && (
        <View style={styles.details}>
          <Text variant="caption" style={[styles.light, styles.detailsTitle]}>
            From the host
          </Text>
          <Text variant="caption" style={styles.light}>
            {meeting.details}
          </Text>
        </View>
      )}
      {action && <View style={styles.action}>{action}</View>}
    </View>
  );
}

function Fact({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={16} color={palette.rust[100]} />
      <Text variant="caption" style={[styles.soft, styles.factText]}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    backgroundColor: palette.rust[600],
    borderRadius: radius.xl,
    padding: space[5],
  },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[2],
  },
  eyebrow: { fontSize: 12, letterSpacing: 1 },
  soft: { color: palette.rust[100] },
  light: { color: palette.cream[50] },
  title: { color: palette.cream[50], fontSize: 24, lineHeight: 30 },
  facts: { gap: space[1] },
  fact: { flexDirection: "row", alignItems: "center", gap: space[2] },
  factText: { flexShrink: 1 },
  details: {
    gap: space[1],
    marginTop: space[2],
    backgroundColor: palette.rust[700],
    borderRadius: radius.md,
    padding: space[3],
  },
  detailsTitle: { fontFamily: fontFamily.bodyBold },
  action: { marginTop: space[3] },
});
