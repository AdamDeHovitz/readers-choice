import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SparklesIcon } from "lucide-react";
import { themeShelf, themesToShow } from "@readers-choice/core/themes";
import { loadPageData } from "@/app/_operations/page-data";
import { listThemes } from "@/server/operations/themes";
import { SuggestThemeDialog } from "@/components/themes/suggest-theme-dialog";
import { ThemeBallot } from "@/components/themes/theme-ballot";
import { ThemeShelf } from "@/components/themes/theme-shelf";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, Section } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Themes" };

export default async function ThemesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: bookClubId } = await params;
  // Non-members land on the club page, which offers to join.
  const { themes } = await loadPageData(
    listThemes,
    { bookClubId },
    { onRefused: () => redirect(`/book-clubs/${bookClubId}`) }
  );

  const ballot = themesToShow(themes, "unused");
  const shelf = themeShelf(themes);
  const upvoted = ballot.filter((theme) => theme.userHasUpvoted).length;

  return (
    <>
      <PageHeader
        title="Themes"
        description="Pitch themes for future meetings, upvote the ones you'd read, and look back at what the club has read."
        actions={<SuggestThemeDialog bookClubId={bookClubId} />}
      />

      {themes.length === 0 ? (
        <EmptyState
          icon={<SparklesIcon />}
          title="No themes yet"
          description="Suggest the first one. Members upvote the themes they'd like to read next."
        />
      ) : (
        <div className="space-y-10">
          <Section
            title="Up for a vote"
            description={
              ballot.length > 0
                ? `You've upvoted ${upvoted} of ${ballot.length}. Upvote every theme you'd happily read.`
                : undefined
            }
          >
            {ballot.length > 0 ? (
              <ThemeBallot themes={ballot} />
            ) : (
              <EmptyState
                icon={<SparklesIcon />}
                title="Every theme has been read"
                description="Suggest the next one for the club to vote on."
              />
            )}
          </Section>

          {shelf.length > 0 && (
            <Section
              title="The shelf"
              description="Every theme the club has used, and the book it read."
            >
              <ThemeShelf entries={shelf} />
            </Section>
          )}
        </div>
      )}
    </>
  );
}
