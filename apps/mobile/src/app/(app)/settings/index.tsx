import * as Linking from "expo-linking";
import { ScrollView, StyleSheet } from "react-native";
import { API_URL } from "@/api/config";
import { sessions, useSession } from "@/auth";
import { LinkRow } from "@/components/link-row";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { confirm } from "@/lib/confirm";
import { space } from "@/theme";

/** The member's account and libraries. The website's Settings also has
 * connected AI apps (web only). */
export default function Settings() {
  const session = useSession();
  if (session.status !== "signedIn") return null;

  async function signOut() {
    const confirmed = await confirm({
      title: "Sign out?",
      message: "You can sign back in any time.",
      confirmLabel: "Sign out",
    });
    if (confirmed) await sessions.signOut();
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
          <ActionRow label="Sign out" destructive onPress={signOut} />
        </RowGroup>
      </Section>
      <Section title="Voting">
        <LinkRow
          href="/settings/libraries"
          icon="library-outline"
          label="Libraries"
          detail="See Libby waits while you vote"
        />
      </Section>
      <Section title="About">
        <RowGroup>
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
