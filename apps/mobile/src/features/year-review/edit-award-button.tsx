import { useRouter } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import type { YearReviewAward } from "@readers-choice/contract/year-review";
import { Icon } from "@/components/icon";
import { colors } from "@/theme";

/** Opens an award's edit sheet (admins). */
export function EditAwardButton({
  bookClubId,
  year,
  award,
  color = colors.primary,
}: {
  bookClubId: string;
  year: number;
  award: YearReviewAward;
  color?: string;
}) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${award.title}`}
      hitSlop={8}
      onPress={() =>
        router.push({
          pathname: "/clubs/[id]/year-review/[awardKey]",
          params: { id: bookClubId, awardKey: award.key, year },
        })
      }
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name="create-outline" size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
});
