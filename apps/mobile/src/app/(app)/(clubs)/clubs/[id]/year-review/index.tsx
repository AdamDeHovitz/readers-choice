import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { getYearReview } from "@readers-choice/contract/year-review";
import { arrangeAwards } from "@readers-choice/core/year-review/display";
import { defaultYearReviewYear } from "@readers-choice/core/year-review/season";
import { useOperationQuery } from "@/api/queries";
import { EmptyState } from "@/components/empty-state";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { Section } from "@/components/section";
import { yearMenu } from "@/features/rankings/year-menu";
import { AwardCard } from "@/features/year-review/award-card";
import { PublishCard } from "@/features/year-review/publish-card";
import { YearHero } from "@/features/year-review/year-hero";
import { colors, space } from "@/theme";

/** A club's awards for a year (yearReview.get). Admins edit and publish them. */
export default function YearReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [year, setYear] = useState(() => defaultYearReviewYear());
  const query = useOperationQuery(getYearReview, { bookClubId: id, year });
  // Its years keep the menu up while another year loads, or fails to.
  const latest = useOperationQuery(getYearReview, {
    bookClubId: id,
    year: defaultYearReviewYear(),
  });
  const refreshControl = useRefreshControl(query);
  const review = query.data;
  const { numbers, sections } = arrangeAwards(review?.awards ?? []);

  return (
    <>
      <Stack.Screen
        options={{
          unstable_headerRightItems: yearMenu(
            (review ?? latest.data)?.years ?? [],
            year,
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
        <QueryStatus query={query} loading="Adding up the year…" />
        {review && (
          <>
            {review.canEdit && (
              <PublishCard
                key={year}
                bookClubId={id}
                year={year}
                publishedAt={review.publishedAt}
                canPublish={review.canPublish}
              />
            )}
            {review.awards.length === 0 ? (
              <EmptyState
                title={
                  review.publishedAt
                    ? "No awards to show"
                    : `The ${year} year in review isn't out yet`
                }
                description={
                  review.publishedAt
                    ? "There isn't enough data for any award this year."
                    : "Your club's admins will publish it when it's ready."
                }
              />
            ) : (
              <YearHero
                bookClubId={id}
                year={year}
                numbers={numbers}
                canEdit={review.canEdit}
              />
            )}
            {sections.map((section) => (
              <Section
                key={section.title}
                title={section.title}
                description={section.description}
              >
                {section.awards.map((award) => (
                  <AwardCard
                    key={award.key}
                    bookClubId={id}
                    year={year}
                    award={award}
                    canEdit={review.canEdit}
                  />
                ))}
              </Section>
            ))}
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
});
