import { StyleSheet, View } from "react-native";
import {
  approveJoinRequest,
  declineJoinRequest,
  type PendingJoinRequest,
} from "@readers-choice/contract/clubs";
import { formatDate } from "@readers-choice/core/date-format";
import { JOIN_REQUEST_COOLDOWN_DAYS } from "@readers-choice/core/join-policy";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { useReport } from "@/lib/report";
import { space } from "@/theme";
import { useBlock } from "./use-block";

/** Someone asking to join, for an admin to let in or turn down. */
export function JoinRequestRow({
  bookClubId,
  request,
  onFailed,
}: {
  bookClubId: string;
  request: PendingJoinRequest;
  /** Another admin may have answered first: a chance to refresh. */
  onFailed: () => void;
}) {
  const approve = useOperationMutation(approveJoinRequest);
  const decline = useOperationMutation(declineJoinRequest);
  const report = useReport();
  const blocking = useBlock();
  const busy = approve.isPending || decline.isPending;
  const error = approve.error ?? decline.error ?? blocking.error;
  const input = { bookClubId, userId: request.userId };

  async function handleDecline() {
    const sure = await confirm({
      title: `Decline ${request.name}?`,
      message: `They won't be told, and can ask again after ${JOIN_REQUEST_COOLDOWN_DAYS} days.`,
      confirmLabel: "Decline",
    });
    if (!sure) return;
    approve.reset();
    decline.mutate(input, { onError: onFailed });
  }

  return (
    <View style={styles.row}>
      <View style={styles.person}>
        <Avatar person={request} />
        <View style={styles.text}>
          <Text variant="bodyBold">{request.name}</Text>
          <Text variant="caption" muted>
            Asked {formatDate(request.requestedAt, "date")}
          </Text>
        </View>
        <IconButton
          name="flag-outline"
          label={`Report ${request.name}`}
          onPress={() =>
            void report({ kind: "person", ...input }, request.name)
          }
        />
        <IconButton
          name={request.isBlocked ? "ban" : "ban-outline"}
          label={`${request.isBlocked ? "Unblock" : "Block"} ${request.name}`}
          disabled={blocking.pending}
          onPress={() => {
            if (request.isBlocked) blocking.unblock(request.userId);
            else {
              void blocking.block(bookClubId, {
                id: request.userId,
                name: request.name,
              });
            }
          }}
        />
      </View>
      {request.message && <Text>{request.message}</Text>}
      {error && <Alert message={error.message} />}
      <View style={styles.actions}>
        <Button
          title="Decline"
          variant="secondary"
          accessibilityLabel={`Decline ${request.name}`}
          style={styles.action}
          pending={decline.isPending}
          disabled={busy}
          onPress={() => void handleDecline()}
        />
        <Button
          title="Approve"
          accessibilityLabel={`Approve ${request.name}`}
          style={styles.action}
          pending={approve.isPending}
          disabled={busy}
          onPress={() => {
            decline.reset();
            approve.mutate(input, { onError: onFailed });
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space[3], padding: space[4] },
  person: { flexDirection: "row", alignItems: "center", gap: space[3] },
  text: { flex: 1 },
  actions: { flexDirection: "row", gap: space[3] },
  action: { flex: 1 },
});
