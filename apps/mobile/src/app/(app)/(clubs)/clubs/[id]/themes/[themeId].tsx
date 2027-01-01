import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { listThemes } from "@readers-choice/contract/themes";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { EditTheme } from "@/features/themes/edit-theme";

/** A member's own theme to reword, over the club's themes. */
export default function EditThemeSheet() {
  const { id, themeId } = useLocalSearchParams<{
    id: string;
    themeId: string;
  }>();
  const router = useRouter();
  const query = useOperationQuery(listThemes, { bookClubId: id });
  const latest = query.data?.themes.find(
    (theme) => theme.id === themeId && theme.canEdit
  );
  // Kept if a refetch says it's gone, so what they typed isn't: saving says why.
  const [theme, setTheme] = useState(latest);
  if (latest && latest !== theme) setTheme(latest);

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the theme…" />
      {query.data && !theme && <Alert message="You can't edit this theme." />}
      {theme && <EditTheme theme={theme} onSaved={() => router.back()} />}
    </FormScreen>
  );
}
