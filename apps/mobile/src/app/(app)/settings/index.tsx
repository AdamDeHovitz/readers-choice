import * as Linking from "expo-linking";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { API_URL } from "@/api/config";
import { sessions, useSession } from "@/auth";
import { deleteAccount } from "@/auth/delete-account";
import { Alert } from "@/components/alert";
import { LinkRow } from "@/components/link-row";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { BlockedPeople } from "@/features/members/blocked-people";
import { NotificationSettings } from "@/features/notifications/notification-settings";
import { confirm } from "@/lib/confirm";
import { space } from "@/theme";

/** The member's account, notifications and libraries. The website's Settings also has
 * connected AI apps (web only). */
export default function Settings() {
  const session = useSession();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (session.status !== "signedIn") return null;

  async function signOut() {
    const confirmed = await confirm({
      title: "Sign out?",
      message: "You can sign back in any time.",
      confirmLabel: "Sign out",
    });
    if (confirmed) await sessions.signOut();
  }

  async function confirmAndDelete() {
    const confirmed = await confirm({
      title: "Delete your account?",
      message:
        "This can't be undone. Your profile, votes, rankings and nomination notes are deleted. Books and themes you added stay in your clubs, without your name.\n\nIf you're a club's only admin, the member who joined first takes over. A club with no other members is deleted.",
      confirmLabel: "Delete account",
    });
    if (!confirmed) return;
    setDeleting(true);
    setError(null);
    try {
      const result = await deleteAccount(sessions);
      if (!result.success) setError(result.error);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <Section
        title="Account"
        description={`${session.user.name} · ${session.user.email}`}
      >
        <RowGroup>
          <ActionRow label="Sign out" disabled={deleting} onPress={signOut} />
          <ActionRow
            label={deleting ? "Deleting account…" : "Delete account"}
            destructive
            disabled={deleting}
            onPress={confirmAndDelete}
          />
        </RowGroup>
        {error && <Alert message={error} />}
      </Section>
      <NotificationSettings />
      <Section title="Voting">
        <LinkRow
          href="/settings/libraries"
          icon="library-outline"
          label="Libraries"
          detail="See Libby waits while you vote"
        />
      </Section>
      <BlockedPeople />
      <Section title="About">
        <RowGroup>
          <ActionRow
            label="Help"
            external
            onPress={() => void Linking.openURL(`${API_URL}/support`)}
          />
          <ActionRow
            label="Community rules"
            external
            onPress={() => void Linking.openURL(`${API_URL}/rules`)}
          />
          <ActionRow
            label="Privacy"
            external
            onPress={() => void Linking.openURL(`${API_URL}/privacy`)}
          />
        </RowGroup>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: space[8], padding: space[6] },
});
