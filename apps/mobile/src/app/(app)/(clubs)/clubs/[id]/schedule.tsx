import { useLocalSearchParams, useRouter } from "expo-router";
import { SectionList, StyleSheet, View } from "react-native";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { splitMeetingTimeline } from "@readers-choice/core/meeting-schedule";
import { useOperationQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { Text } from "@/components/text";
import { MeetingRow } from "@/features/meetings/meeting-row";
import { colors, radius, space } from "@/theme";
import { count } from "@readers-choice/core/plural";

/** A club's meetings (meetings.list): upcoming soonest first, then past. */
export default function ClubSchedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useOperationQuery(listClubMeetings, { bookClubId: id });
  const refreshControl = useRefreshControl(query);
  const meetings = query.data?.meetings ?? [];
  const { upcoming, past } = splitMeetingTimeline(meetings);

  const sections = [
    { title: "Upcoming", upcoming: true, data: upcoming },
    { title: "Past", upcoming: false, data: past },
  ].filter((section) => section.data.length > 0);

  return (
    <SectionList
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
      contentContainerStyle={styles.content}
      sections={sections}
      keyExtractor={(meeting) => meeting.id}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <Text
          variant="heading"
          accessibilityRole="header"
          style={styles.sectionHeader}
        >
          {section.title}
        </Text>
      )}
      renderItem={({ item, index, section }) => (
        <View
          style={[
            styles.item,
            index === 0 && styles.first,
            index === section.data.length - 1 && styles.last,
          ]}
        >
          <MeetingRow
            bookClubId={id}
            meeting={item}
            upcoming={section.upcoming}
            canManage={query.data?.canSchedule ?? false}
          />
        </View>
      )}
      refreshControl={refreshControl}
      ListHeaderComponent={
        <>
          <QueryStatus query={query} loading="Loading the schedule…" />
          {query.data && (
            <View style={styles.header}>
              {meetings.length > 0 && (
                <Text muted>{count(meetings.length, "meeting")}</Text>
              )}
              {query.data.canSchedule && (
                <>
                  <Button
                    title="Schedule a meeting"
                    onPress={() =>
                      router.push({
                        pathname: "/clubs/[id]/schedule-meeting",
                        params: { id },
                      })
                    }
                  />
                  <Button
                    title="Log a past meeting"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: "/clubs/[id]/log-past-meeting",
                        params: { id },
                      })
                    }
                  />
                </>
              )}
              <LinkRow
                href={{ pathname: "/clubs/[id]/calendar", params: { id } }}
                icon="calendar-outline"
                label="Add to calendar"
                detail="Follow the club's meetings in your calendar app"
              />
            </View>
          )}
        </>
      }
      ListEmptyComponent={
        query.data && (
          <EmptyState
            title="No meetings yet"
            description="Scheduled meetings will show up here."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { padding: space[6], paddingBottom: space[12] },
  header: { gap: space[3], marginBottom: space[3] },
  sectionHeader: { marginTop: space[4], marginBottom: space[2] },
  // Each section reads as one rounded card of rows, like the web's list.
  item: {
    overflow: "hidden",
    borderColor: colors.border,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  last: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
});
