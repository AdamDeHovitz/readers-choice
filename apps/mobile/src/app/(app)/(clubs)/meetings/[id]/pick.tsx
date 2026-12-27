import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import {
  finalizeMeeting,
  type Nomination,
} from "@readers-choice/contract/meetings";
import { isMeetingOver } from "@readers-choice/core/meeting-schedule";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { RowGroup, SwitchRow } from "@/components/row-group";
import { Section } from "@/components/section";
import { BookLine } from "@/features/books/book-line";
import { useMeeting } from "@/features/meetings/use-meeting";
import { confirm } from "@/lib/confirm";
import { colors, space } from "@/theme";

/** An admin picks the meeting's book, which closes voting (meetings.finalize). */
export default function PickBook() {
  const router = useRouter();
  const query = useMeeting();
  const finalize = useOperationMutation(finalizeMeeting);
  const meeting = query.data;
  const [notifyClub, setNotifyClub] = useState(true);

  async function pick({ book }: Nomination) {
    if (!meeting) return;
    const sure = await confirm({
      title: `Pick ${book.title}?`,
      message: "This closes voting and shows the club its next book.",
      confirmLabel: "Pick it",
      destructive: false,
    });
    if (!sure) return;
    finalize.mutate(
      { meetingId: meeting.id, selectedBookId: book.id, notifyClub },
      { onSuccess: () => router.back() }
    );
  }

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the books…" />
      {finalize.isError && <Alert message={finalize.error.message} />}
      {meeting && (
        <Section
          title="Pick the book"
          description="Usually the vote's winner, but it's up to you."
        >
          {!isMeetingOver(meeting) && (
            <RowGroup>
              <SwitchRow
                label="Notify the club"
                value={notifyClub}
                onChange={setNotifyClub}
              />
            </RowGroup>
          )}
          <RowGroup>
            {meeting.nominations.map((nomination) => (
              <Pressable
                key={nomination.id}
                accessibilityRole="button"
                accessibilityLabel={`Pick ${nomination.book.title}`}
                disabled={finalize.isPending}
                onPress={() => void pick(nomination)}
                style={({ pressed }) => [
                  styles.row,
                  (pressed || finalize.isPending) && styles.pressed,
                ]}
              >
                <BookLine book={nomination.book} />
              </Pressable>
            ))}
          </RowGroup>
        </Section>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  row: { padding: space[3] },
  pressed: { backgroundColor: colors.muted },
});
