import { useRouter } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { NewClubForm } from "@/features/clubs/new-club-form";
import { space } from "@/theme";

/** Start a club. Its creator is its first admin. */
export default function NewClub() {
  const router = useRouter();
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <NewClubForm
        onCreated={(id) => {
          router.back();
          router.push({ pathname: "/clubs/[id]", params: { id } });
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space[6], paddingTop: space[8] },
});
