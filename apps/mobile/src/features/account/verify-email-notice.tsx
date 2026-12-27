import { StyleSheet, View } from "react-native";
import {
  emailStatus,
  resendVerification,
} from "@readers-choice/contract/account";
import { useOperationMutation, useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { colors, radius, space } from "@/theme";

/**
 * For someone who signed up with a password and hasn't opened our email: they
 * can't join or start a club until they do. Shows nothing for anyone else.
 */
export function VerifyEmailNotice() {
  const status = useOperationQuery(emailStatus, {});
  const resend = useOperationMutation(resendVerification);
  if (!status.data || status.data.isVerified) return null;

  return (
    <View style={styles.notice}>
      <Text variant="bodyBold">Confirm your email to join or start a club</Text>
      <Text>
        Open the link we sent to {status.data.email}. Wrong address? Delete this
        account in Settings, then sign up again.
      </Text>
      {resend.isError && <Alert message={resend.error.message} />}
      <Button
        title={resend.isSuccess ? "Email sent" : "Resend email"}
        variant="secondary"
        pending={resend.isPending}
        disabled={resend.isSuccess}
        onPress={() => resend.mutate({})}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    gap: space[3],
    padding: space[4],
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
});
