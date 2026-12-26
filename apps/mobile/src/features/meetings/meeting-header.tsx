import { StyleSheet, View } from "react-native";
import type { Meeting } from "@readers-choice/contract/meetings";
import { formatDate } from "@readers-choice/core/date-format";
import {
  getMeetingPhase,
  upNextDeadline,
} from "@readers-choice/core/meeting-schedule";
import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { useReport } from "@/lib/report";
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
  const deadline = upNextDeadline(meeting);
  const report = useReport();
  // An admin is who it's waiting for, and has the button right below.
  const showDeadline =
    deadline &&
    !(
      meeting.canManage && getMeetingPhase(meeting) === "awaiting_finalization"
    );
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
        {showDeadline && (
          <Fact icon="time-outline">
            {deadline.at
              ? `${deadline.label} ${formatDate(deadline.at, "deadline")}`
              : deadline.label}
          </Fact>
        )}
      </View>
      {meeting.details && (
        <View style={styles.host}>
          <Text variant="bodyBold">From the host</Text>
          <Text>{meeting.details}</Text>
          {!meeting.canManage && (
            <Text
              accessibilityRole="button"
              variant="caption"
              muted
              style={styles.report}
              onPress={() =>
                void report(
                  { kind: "meeting", meetingId: meeting.id },
                  "this note"
                )
              }
            >
              Report this note
            </Text>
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
  report: { textDecorationLine: "underline", paddingVertical: space[2] },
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
