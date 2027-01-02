import { StyleSheet, View } from "react-native";
import type { Meeting } from "@readers-choice/contract/meetings";
import { formatDate } from "@readers-choice/core/date-format";
import {
  adminTodo,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { ReportLink } from "@/components/report-link";
import { colors, radius, space } from "@/theme";
import { MeetingStatusBadge } from "./status-badge";

/** What a meeting is called: its theme, or its date. */
export function meetingTitle(meeting: Meeting): string {
  return (
    meeting.theme?.name ??
    `Meeting of ${formatDate(meeting.meetingDate, "date")}`
  );
}

/** A meeting's name, when it is, what it's waiting for, and the host's note. */
export function MeetingHeader({ meeting }: { meeting: Meeting }) {
  const progress = { ...meeting, nominationCount: meeting.nominations.length };
  // What it's waiting for an admin to do is right below.
  const deadline =
    meeting.canManage && adminTodo(progress)
      ? null
      : upNextDeadline(progress, meeting.canManage);
  return (
    <View style={styles.header}>
      <MeetingStatusBadge meeting={meeting} />
      <Text variant="title" accessibilityRole="header">
        {meetingTitle(meeting)}
      </Text>
      <View style={styles.facts}>
        <Fact icon="calendar-outline">
          {formatDate(meeting.meetingDate, "meeting")}
        </Fact>
        {deadline && (
          <Fact icon="time-outline">
            {deadline.at
              ? `${deadline.label} ${formatDate(deadline.at, "deadline")}`
              : deadline.label}
          </Fact>
        )}
      </View>
      {meeting.theme && !meeting.canManage && (
        <ReportLink
          label="Report theme"
          target={{ kind: "theme", themeId: meeting.theme.id }}
          what="this theme"
        />
      )}
      {meeting.details && (
        <View style={styles.host}>
          <Text variant="bodyBold">From the host</Text>
          <Text>{meeting.details}</Text>
          {!meeting.canManage && (
            <ReportLink
              label="Report this note"
              target={{ kind: "meeting", meetingId: meeting.id }}
              what="this note"
            />
          )}
        </View>
      )}
    </View>
  );
}

function Fact({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} color={colors.mutedForeground} />
      <Text muted style={styles.factText}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: space[3] },
  facts: { gap: space[1] },
  fact: { flexDirection: "row", alignItems: "center", gap: space[2] },
  factText: { flexShrink: 1 },
  host: {
    gap: space[1],
    marginTop: space[1],
    padding: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
});
