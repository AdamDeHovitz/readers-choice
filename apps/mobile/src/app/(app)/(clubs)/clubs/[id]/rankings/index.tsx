import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import {
  getClubRanking,
  getMyRanking,
} from "@readers-choice/contract/rankings";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { SegmentedControl } from "@/components/segmented-control";
import { ClubRanking } from "@/features/rankings/club-ranking";
import { MyRanking, useSaveError } from "@/features/rankings/my-ranking";
import { yearMenu } from "@/features/rankings/year-menu";
import { colors, space } from "@/theme";

const VIEWS = [
  { value: "mine", label: "My ranking" },
  { value: "club", label: "Club ranking" },
] as const;

/** A year's books: the reader's own order (rankings.mine), and the club's (rankings.club). */
export default function Rankings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [view, setView] = useState<"mine" | "club">("mine");
  // Undefined until they pick one: each view then opens on its latest.
  const [year, setYear] = useState<number>();
  const latestMine = useOperationQuery(getMyRanking, { bookClubId: id });
  const latestClub = useOperationQuery(getClubRanking, { bookClubId: id });
  // The latest year goes without its number, so it's cached only once.
  const mineYear = year === latestMine.data?.year ? undefined : year;
  const clubYear = year === latestClub.data?.year ? undefined : year;
  const mine = useOperationQuery(getMyRanking, {
    bookClubId: id,
    year: mineYear,
  });
  const club = useOperationQuery(getClubRanking, {
    bookClubId: id,
    year: clubYear,
  });
  const [query, latest] =
    view === "mine" ? [mine, latestMine] : [club, latestClub];
  const saveError = useSaveError(id);
  const refreshControl = useRefreshControl(mine, club);

  return (
    <>
      <Stack.Screen
        options={{
          unstable_headerRightItems: yearMenu(
            // The latest's years, so the menu stays while a year loads or fails.
            latest.data?.years ?? [],
            query.data?.year ?? year ?? null,
            setYear
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
      >
        <SegmentedControl
          label="Whose ranking"
          options={VIEWS}
          value={view}
          onChange={setView}
        />
        {saveError && <Alert message={saveError} />}
        <QueryStatus query={query} loading="Loading rankings…" />
        {view === "mine" && mine.data && (
          <MyRanking
            key={mine.data.year}
            bookClubId={id}
            requestedYear={mineYear}
            data={mine.data}
          />
        )}
        {view === "club" && club.data && (
          <ClubRanking bookClubId={id} data={club.data} />
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[5], padding: space[6], paddingBottom: space[12] },
});
