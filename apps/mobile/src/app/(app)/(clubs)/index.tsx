import { Stack, useRouter } from "expo-router";
import { FlatList, StyleSheet } from "react-native";
import { listMyClubs } from "@readers-choice/contract/clubs";
import { useOperationQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { VerifyEmailNotice } from "@/features/account/verify-email-notice";
import { ClubCard } from "@/features/clubs/club-card";
import { NotificationOffer } from "@/features/notifications/notification-offer";
import { space } from "@/theme";

/** The member's clubs (clubs.mine), like the website's dashboard. */
export default function MyClubs() {
  const router = useRouter();
  const clubs = useOperationQuery(listMyClubs, {});
  const refreshControl = useRefreshControl(clubs);

  return (
    <>
      <Stack.Screen
        options={{
          // A native bar button: a custom view here can't be tapped by
          // VoiceOver, since iOS wraps it in a button of its own.
          unstable_headerRightItems: () => [
            {
              type: "button",
              label: "New club",
              accessibilityLabel: "New club",
              icon: { type: "sfSymbol", name: "plus" },
              onPress: () => router.push("/new-club"),
            },
          ],
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={clubs.data?.clubs ?? []}
        keyExtractor={(club) => club.id}
        renderItem={({ item }) => <ClubCard club={item} />}
        contentContainerStyle={styles.list}
        refreshControl={refreshControl}
        // Only while there's something to say: an empty header leaves a gap.
        // Nobody with a club still has an email to confirm.
        ListHeaderComponent={
          clubs.data?.clubs.length && !clubs.isError ? undefined : (
            <>
              <QueryStatus query={clubs} loading="Loading your clubs…" />
              <VerifyEmailNotice />
            </>
          )
        }
        // Last, so it never pushes a club down as it appears.
        ListFooterComponent={
          clubs.data && clubs.data.clubs.length > 0 ? (
            <NotificationOffer message="Hear when a meeting is set or a book is picked." />
          ) : undefined
        }
        ListEmptyComponent={
          clubs.data && (
            <EmptyState
              title="No book clubs yet"
              description="Find one to join, start your own, or ask a friend for their club's invite link."
              action={
                <Button
                  title="Browse clubs"
                  onPress={() => router.navigate("/browse")}
                />
              }
            />
          )
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: space[3], padding: space[6] },
});
