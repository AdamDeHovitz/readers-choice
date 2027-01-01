import { StyleSheet, View } from "react-native";
import type { BookMeeting } from "@readers-choice/contract/books";
import {
  bookHistorySummary,
  bookOutcomeDetail,
  bookOutcomeLabel,
  nominatorLabel,
} from "@readers-choice/core/book-history";
import { formatDate } from "@readers-choice/core/date-format";
import { Badge } from "@/components/badge";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { ReportLink } from "@/components/report-link";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { colors, space } from "@/theme";

/** Every meeting a book was nominated or picked for, newest first. */
export function BookMeetings({ meetings }: { meetings: BookMeeting[] }) {
  if (meetings.length === 0) return null;
  return (
    <Section
      title="In your club"
      description={bookHistorySummary(meetings) ?? undefined}
    >
      <RowGroup>
        {meetings.map((meeting) => (
          <Meeting key={meeting.meetingId} meeting={meeting} />
        ))}
      </RowGroup>
    </Section>
  );
}

function Meeting({ meeting }: { meeting: BookMeeting }) {
  const date = formatDate(meeting.meetingDate, "date");
  const outcome = bookOutcomeLabel(meeting);
  const detail = bookOutcomeDetail(meeting);
  return (
    <>
      <PressableLink
        href={{
          pathname: "/meetings/[id]",
          params: { id: meeting.meetingId },
        }}
        accessibilityLabel={[date, outcome, meeting.themeName, detail]
          .filter(Boolean)
          .join(", ")}
        accessibilityHint="Opens the meeting"
        style={styles.row}
      >
        <View style={styles.text}>
          <View style={styles.title}>
            <Text variant="bodyBold">{date}</Text>
            <Badge
              label={outcome}
              variant={meeting.outcome === "picked" ? "primary" : "default"}
            />
          </View>
          {meeting.themeName && (
            <Text variant="caption" muted>
              {meeting.themeName}
            </Text>
          )}
          {detail && <Text variant="caption">{detail}</Text>}
        </View>
        <Icon name="chevron-forward" size={18} color={colors.mutedForeground} />
      </PressableLink>
      <Nomination nomination={meeting.nomination} />
    </>
  );
}

/** Why it was nominated, and by whom where the viewer may know. */
function Nomination({ nomination }: Pick<BookMeeting, "nomination">) {
  const nominator = nominatorLabel(nomination);
  if (!nomination || !(nomination.nominationNote || nominator)) return null;
  return (
    <View style={styles.nomination}>
      <View style={styles.note}>
        {nomination.nominationNote && (
          <Text style={styles.quote}>{nomination.nominationNote}</Text>
        )}
        {nominator && (
          <Text variant="caption" muted>
            Nominated by {nominator}
          </Text>
        )}
      </View>
      {nomination.nominationNote && !nomination.isViewerNomination && (
        <ReportLink
          label="Report this note"
          target={{ kind: "nomination", bookOptionId: nomination.id }}
          what="this note"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[4],
  },
  text: { flex: 1, gap: space[1] },
  title: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space[2],
  },
  nomination: { paddingHorizontal: space[4], paddingBottom: space[3] },
  note: {
    gap: space[1],
    paddingLeft: space[3],
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
  },
  quote: { fontStyle: "italic" },
});
