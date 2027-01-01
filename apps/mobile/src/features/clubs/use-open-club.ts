import { useRouter } from "expo-router";

/**
 * Open a club from another tab, straight above My clubs. Otherwise back would
 * lead to whatever was open there, such as another club's members.
 */
export function useOpenClub(): (id: string) => void {
  const router = useRouter();
  return (id) => {
    router.dismissTo("/");
    router.push({ pathname: "/clubs/[id]", params: { id } });
  };
}
