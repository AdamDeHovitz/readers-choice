import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { themeBallot, themeShelf } from "@readers-choice/core/themes";
import { loadPageData } from "@/app/_operations/page-data";
import { getThemeDeck, listThemes } from "@/server/operations/themes";
import { SuggestThemeDialog } from "@/components/themes/suggest-theme-dialog";
import { ThemeBoard } from "@/components/themes/theme-board";
import { ThemeShelf } from "@/components/themes/theme-shelf";
import { PageHeader, Section } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Themes" };

export default async function ThemesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: bookClubId } = await params;
  // Non-members land on the club page, which offers to join.
  const onRefused = () => redirect(`/book-clubs/${bookClubId}`);
  const [{ themes }, { cards }] = await Promise.all([
    loadPageData(listThemes, { bookClubId }, { onRefused }),
    loadPageData(getThemeDeck, { bookClubId }, { onRefused }),
  ]);
  const shelf = themeShelf(themes);

  return (
    <>
      <PageHeader
        title="Themes"
        description="Say which themes interest you, pitch your own, and look back at what the club has read."
        actions={<SuggestThemeDialog bookClubId={bookClubId} />}
      />

      <div className="space-y-10">
        <ThemeBoard
          bookClubId={bookClubId}
          cards={cards}
          ballot={themeBallot(themes)}
        />

        {shelf.length > 0 && (
          <Section
            title="The shelf"
            description="Every theme the club has used, and the book it read."
          >
            <ThemeShelf entries={shelf} />
          </Section>
        )}
      </div>
    </>
  );
}
