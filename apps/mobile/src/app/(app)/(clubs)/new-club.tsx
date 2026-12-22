import { useRouter } from "expo-router";
import { FormScreen } from "@/components/form-screen";
import { NewClubForm } from "@/features/clubs/new-club-form";

/** Start a club. Its creator is its first admin. */
export default function NewClub() {
  const router = useRouter();
  return (
    <FormScreen>
      <NewClubForm
        onCreated={(id) => {
          router.back();
          router.push({ pathname: "/clubs/[id]", params: { id } });
        }}
      />
    </FormScreen>
  );
}
