import type { Href } from "expo-router";
import { StyleSheet, View } from "react-native";
import type { ClubSetup, ClubSetupStep } from "@readers-choice/core/club-setup";
import { Icon } from "@/components/icon";
import { PressableLink } from "@/components/pressable-link";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { Text } from "@/components/text";
import { colors, palette, space } from "@/theme";

/**
 * What a new club's admins have left to do, on its home until it's running,
 * as on the website (apps/web/components/book-clubs/club-setup-card.tsx).
 */
export function ClubSetupCard({
  bookClubId,
  setup: { steps, meetingId },
}: {
  bookClubId: string;
  setup: ClubSetup;
}) {
  const done = steps.filter((step) => step.state === "done").length;
  return (
    <Section
      title="Set up your club"
      description={`${done} of ${steps.length} done`}
    >
      <RowGroup>
        {steps.map((step) => {
          const href = stepHref(step, bookClubId, meetingId);
          const label = `${step.label}${step.state === "done" ? ", done" : ""}, ${step.detail}`;
          return href ? (
            <PressableLink
              key={step.key}
              href={href}
              accessibilityLabel={label}
              style={styles.row}
            >
              <StepContent step={step} />
            </PressableLink>
          ) : (
            <View
              key={step.key}
              accessible
              accessibilityLabel={label}
              style={styles.row}
            >
              <StepContent step={step} />
            </View>
          );
        })}
      </RowGroup>
    </Section>
  );
}

/** Where a step is done, if it can be now. */
function stepHref(
  { key, state }: ClubSetupStep,
  bookClubId: string,
  meetingId: string | null
): Href | null {
  if (state !== "ready") return null;
  const params = { id: bookClubId };
  switch (key) {
    case "invite":
      return { pathname: "/clubs/[id]/invite", params };
    case "schedule":
      return { pathname: "/clubs/[id]/schedule-meeting", params };
    case "nominate":
      return (
        meetingId && { pathname: "/meetings/[id]", params: { id: meetingId } }
      );
  }
}

function StepContent({
  step: { label, detail, state },
}: {
  step: ClubSetupStep;
}) {
  return (
    <>
      <Icon
        name={state === "done" ? "checkmark-circle" : "ellipse-outline"}
        size={26}
        color={ICON_COLORS[state]}
      />
      <View style={styles.text}>
        <Text variant="bodyBold" muted={state !== "ready"}>
          {label}
        </Text>
        <Text variant="caption" muted>
          {detail}
        </Text>
      </View>
      {state === "ready" && (
        <Icon name="chevron-forward" color={colors.mutedForeground} />
      )}
    </>
  );
}

const ICON_COLORS = {
  done: palette.sage[600],
  ready: colors.primary,
  waiting: colors.border,
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: 64,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  text: { flex: 1 },
});
