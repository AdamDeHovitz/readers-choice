import { useEffect, useRef } from "react";
import { Platform, Share, StyleSheet, View } from "react-native";
import {
  createInviteLink,
  deactivateInviteLink,
} from "@readers-choice/contract/invites";
import { inviteUrl } from "@readers-choice/core/invite-code";
import { API_URL } from "@/api/config";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { QueryError } from "@/components/query-error";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { colors, radius, space } from "@/theme";

/** The club's invite link, to share or turn off. Made on opening if there's none. */
export function InviteLink({
  bookClubId,
  onTurnedOff,
}: {
  bookClubId: string;
  onTurnedOff: () => void;
}) {
  const create = useOperationMutation(createInviteLink);
  const turnOff = useOperationMutation(deactivateInviteLink);
  const { mutate } = create;
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    mutate({ bookClubId });
  }, [mutate, bookClubId]);

  const code = create.data?.code;
  const url = code && inviteUrl(API_URL, code);

  async function handleTurnOff(target: string) {
    const sure = await confirm({
      title: "Turn off this link?",
      message:
        "It stops working for everyone you've sent it to. You can make a new one any time.",
      confirmLabel: "Turn off",
    });
    if (!sure) return;
    turnOff.mutate({ bookClubId, code: target }, { onSuccess: onTurnedOff });
  }

  return (
    <Section
      title="Invite people"
      description="Anyone with this link joins right away, without waiting for approval. It doesn't expire."
    >
      {create.isError && (
        <QueryError
          error={create.error}
          retry={() => create.mutate({ bookClubId })}
        />
      )}
      {turnOff.isError && <Alert message={turnOff.error.message} />}
      {!create.isError && (
        <View style={styles.link}>
          <Text selectable={!!url} muted={!url}>
            {url ?? "Getting the link…"}
          </Text>
        </View>
      )}
      <Button
        title="Share link"
        icon="share-outline"
        disabled={!url || turnOff.isPending}
        onPress={() => {
          if (!url) return;
          // iOS previews a url, and its share sheet has Copy.
          void Share.share(Platform.OS === "ios" ? { url } : { message: url });
        }}
      />
      {code && (
        <RowGroup>
          <ActionRow
            label="Turn off this link"
            destructive
            disabled={turnOff.isPending}
            onPress={() => void handleTurnOff(code)}
          />
        </RowGroup>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  link: {
    padding: space[4],
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
