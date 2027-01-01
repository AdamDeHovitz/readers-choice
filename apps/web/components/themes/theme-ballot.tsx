"use client";

import { startTransition, useOptimistic, useState } from "react";
import { HeartIcon, Trash2Icon, XIcon } from "lucide-react";
import type { ClubTheme } from "@readers-choice/contract/themes";
import {
  inFirstSeenOrder,
  leadingThemeId,
  THEME_VOTE_LABELS,
  themeBallot,
  themeVoteSummary,
  TOP_THEMES_SHOWN,
  withVote,
  type ThemeVote,
} from "@readers-choice/core/themes";
import { deleteTheme, setThemeVote } from "@/app/actions/themes";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { EditThemeDialog } from "./edit-theme-dialog";
import { Suggester } from "./suggester";

interface ThemeBallotProps {
  bookClubId: string;
  /** The themes still up for a vote, best score first. */
  themes: ClubTheme[];
  /** Theme ids in the order to keep rows in, or null to rank them. */
  heldOrder: string[] | null;
  onHoldOrder: (order: string[]) => void;
}

/**
 * The club's top themes: see what's ahead and who suggested it, change your
 * answer, and edit or delete your own. A theme's count shows once you've answered, so
 * it doesn't sway you.
 */
export function ThemeBallot({
  bookClubId,
  themes,
  heldOrder,
  onHoldOrder,
}: ThemeBallotProps) {
  const answer = useAction(setThemeVote, { refresh: false });
  const remove = useAction(deleteTheme);
  const [optimisticThemes, voteOptimistically] = useOptimistic(
    themes,
    (
      current: ClubTheme[],
      { themeId, vote }: { themeId: string; vote: ThemeVote | null }
    ) => withVote(current, themeId, vote)
  );
  const rows = heldOrder
    ? inFirstSeenOrder(optimisticThemes, heldOrder)
    : themeBallot(optimisticThemes);
  const leaderId = leadingThemeId(optimisticThemes);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? rows : rows.slice(0, TOP_THEMES_SHOWN);
  const [deleting, setDeleting] = useState<string | null>(null);

  function handleVote(theme: ClubTheme, pressed: ThemeVote) {
    // Pressing your current answer again takes it back.
    const vote = theme.userVote === pressed ? null : pressed;
    onHoldOrder(rows.map((row) => row.id));
    startTransition(async () => {
      voteOptimistically({ themeId: theme.id, vote });
      await answer.run({ bookClubId, theme: { themeId: theme.id }, vote });
    });
  }

  async function handleDelete(theme: ClubTheme) {
    if (!confirm(`Delete the theme "${theme.name}"?`)) return;
    setDeleting(theme.id);
    await remove.run({ themeId: theme.id });
    setDeleting(null);
  }

  const error = answer.error ?? remove.error;

  return (
    <div className="space-y-3">
      {error && <Alert variant="destructive">{error}</Alert>}
      <ol className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {shown.map((theme) => (
          <li key={theme.id} className="space-y-2 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                {theme.id === leaderId && theme.userVote && (
                  <Badge variant="active">Most wanted</Badge>
                )}
                <h3 className="text-foreground text-base leading-snug font-bold break-words">
                  {theme.name}
                </h3>
                {theme.pitch && (
                  <p className="text-dark-700 text-sm whitespace-pre-line">
                    {theme.pitch}
                  </p>
                )}
                {theme.submittedBy && (
                  <Suggester
                    person={theme.submittedBy}
                    className="text-subtle-foreground text-xs"
                  />
                )}
              </div>
              {(theme.canEdit || theme.canDelete) && (
                <div className="-mt-2 -mr-2 flex shrink-0">
                  {theme.canEdit && <EditThemeDialog theme={theme} />}
                  {theme.canDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(theme)}
                      disabled={deleting === theme.id}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${theme.name}`}
                      title="Delete theme"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <VoteToggle
                theme={theme}
                vote="not_interested"
                onPress={handleVote}
              />
              <VoteToggle
                theme={theme}
                vote="interested"
                onPress={handleVote}
              />
              {theme.userVote && (
                <p className="text-muted-foreground min-w-0 text-sm tabular-nums">
                  {themeVoteSummary(theme)}
                </p>
              )}
              {!theme.isStarter && !theme.canEdit && (
                <ReportDialog
                  target={{ kind: "theme", themeId: theme.id }}
                  what="this theme"
                  className="ml-auto"
                />
              )}
            </div>
          </li>
        ))}
      </ol>
      {!showAll && rows.length > shown.length && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setShowAll(true)}
        >
          Show all {rows.length}
        </Button>
      )}
    </div>
  );
}

function VoteToggle({
  theme,
  vote,
  onPress,
}: {
  theme: ClubTheme;
  vote: ThemeVote;
  onPress: (theme: ClubTheme, vote: ThemeVote) => void;
}) {
  const pressed = theme.userVote === vote;
  const label = THEME_VOTE_LABELS[vote];
  const Icon = vote === "interested" ? HeartIcon : XIcon;
  return (
    <button
      type="button"
      onClick={() => onPress(theme, vote)}
      aria-pressed={pressed}
      aria-label={`${label}: ${theme.name}`}
      title={label}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-xl border transition-colors duration-150 motion-reduce:transition-none [&_svg]:size-4",
        !pressed &&
          "border-dark-900/20 bg-card text-foreground hover:border-rust-600 hover:text-rust-700",
        pressed &&
          (vote === "interested"
            ? "border-rust-600 bg-rust-600 text-primary-foreground hover:bg-rust-700"
            : "border-dark-600 bg-dark-600 text-cream-50 hover:bg-dark-700")
      )}
    >
      <Icon
        aria-hidden
        className={cn(pressed && vote === "interested" && "fill-current")}
      />
    </button>
  );
}
