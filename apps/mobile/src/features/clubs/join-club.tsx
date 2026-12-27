import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  cancelJoinRequest,
  joinClub,
  type BrowsableClub,
} from "@readers-choice/contract/clubs";
import { formatDate } from "@readers-choice/core/date-format";
import { JOIN_REQUEST_MESSAGE_MAX } from "@readers-choice/core/join-policy";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Text } from "@/components/text";
import { TextField } from "@/components/text-field";
import { NotificationOffer } from "@/features/notifications/notification-offer";
import { useReport } from "@/lib/report";
import { space } from "@/theme";
import { ClubStatus, memberCount } from "./browse-row";
import { ClubTile } from "./club-tile";

/**
 * A club from Browse, and the one thing to do next: join it, ask to join
 * (clubs.join), withdraw the request, or open it once you're in.
 */
export function JoinClub({
  club,
  onOpen,
}: {
  club: BrowsableClub;
  onOpen: () => void;
}) {
  const join = useOperationMutation(joinClub);
  const cancel = useOperationMutation(cancelJoinRequest);
  const report = useReport();
  const error = join.error ?? cancel.error;

  return (
    <View style={styles.page}>
      <View style={styles.heading}>
        <ClubTile club={club} />
        <View style={styles.headingText}>
          <Text variant="title" accessibilityRole="header">
            {club.name}
          </Text>
          <View style={styles.meta}>
            <ClubStatus club={club} />
            <Text variant="caption" muted>
              {memberCount(club)}
            </Text>
          </View>
        </View>
      </View>
      {club.description && <Text>{club.description}</Text>}
      {error && <Alert message={error.message} />}

      <NextStep club={club} join={join} cancel={cancel} onOpen={onOpen} />
      <RowGroup>
        <ActionRow
          label="Report this club"
          onPress={() =>
            void report({ kind: "club", bookClubId: club.id }, "this club")
          }
        />
      </RowGroup>
    </View>
  );
}

function NextStep({
  club,
  join,
  cancel,
  onOpen,
}: {
  club: BrowsableClub;
  join: ReturnType<typeof useOperationMutation<typeof joinClub>>;
  cancel: ReturnType<typeof useOperationMutation<typeof cancelJoinRequest>>;
  onOpen: () => void;
}) {
  const [message, setMessage] = useState("");

  if (club.isMember) return <Button title="Open club" onPress={onOpen} />;

  if (club.hasPendingRequest) {
    return (
      <>
        <Text muted>
          Request sent. An admin will review it, and the club shows up in My
          clubs once you&apos;re in.
        </Text>
        <NotificationOffer message="Hear when an admin lets you in." />
        <Button
          title="Cancel request"
          variant="secondary"
          pending={cancel.isPending}
          onPress={() => {
            join.reset();
            cancel.mutate({ bookClubId: club.id });
          }}
        />
      </>
    );
  }

  if (club.canRequestAgainAt) {
    return (
      <Text muted>
        You can&apos;t ask to join right now. You can ask again on{" "}
        {formatDate(club.canRequestAgainAt, "date")}, or join any time with an
        invite link from a member.
      </Text>
    );
  }

  const asks = club.joinPolicy === "request";
  return (
    <>
      {asks && (
        <TextField
          label="Note to the admins"
          hint="(optional)"
          placeholder="Who you are, or how you know the club"
          value={message}
          onChangeText={setMessage}
          maxLength={JOIN_REQUEST_MESSAGE_MAX}
          multiline
        />
      )}
      <Button
        title={asks ? "Ask to join" : "Join club"}
        pending={join.isPending}
        onPress={() => {
          cancel.reset();
          join.mutate({ bookClubId: club.id, message });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: space[5] },
  heading: { flexDirection: "row", gap: space[4] },
  headingText: { flex: 1, gap: space[2] },
  meta: { flexDirection: "row", alignItems: "center", gap: space[2] },
});
