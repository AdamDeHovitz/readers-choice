import { StyleSheet, View } from "react-native";
import { setYearReviewPublished } from "@readers-choice/contract/year-review";
import { formatDate } from "@readers-choice/core/date-format";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Text } from "@/components/text";
import { confirm } from "@/lib/confirm";
import { colors, radius, space } from "@/theme";

/** Admins: whether members can see the review, and the button for it. */
export function PublishCard({
  bookClubId,
  year,
  publishedAt,
}: {
  bookClubId: string;
  year: number;
  publishedAt: string | null;
}) {
  const publish = useOperationMutation(setYearReviewPublished);
  const published = publishedAt !== null;

  async function toggle() {
    if (!published) {
      const sure = await confirm({
        title: `Publish the ${year} year in review?`,
        message: "Every member will see the awards you've left shown.",
        confirmLabel: "Publish",
        destructive: false,
      });
      if (!sure) return;
    }
    publish.mutate({ bookClubId, year, published: !published });
  }

  return (
    <View style={styles.card}>
      {published ? (
        <Badge
          label={`Published ${formatDate(publishedAt, "date")}`}
          variant="primary"
        />
      ) : (
        <Badge label="Draft" />
      )}
      <Text variant="caption" muted>
        {published
          ? "Members can see the awards you've left shown. Changes show up for them right away."
          : "Only admins can see this. Hide or edit any award, then publish for the club."}
      </Text>
      {publish.isError && <Alert message={publish.error.message} />}
      <Button
        title={published ? "Unpublish" : "Publish to members"}
        variant={published ? "secondary" : "primary"}
        pending={publish.isPending}
        onPress={() => void toggle()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[3],
    padding: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
});
