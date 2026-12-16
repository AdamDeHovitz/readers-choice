"use client";

import { startTransition, useOptimistic, useState } from "react";
import { ArrowUpIcon, Trash2Icon } from "lucide-react";
import type { ClubTheme } from "@readers-choice/contract/themes";
import { leadingThemeId } from "@readers-choice/core/themes";
import { deleteTheme, toggleThemeUpvote } from "@/app/actions/themes";
import { Alert } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";

interface ThemeBallotProps {
  /** The themes still up for a vote, most upvoted first. */
  themes: ClubTheme[];
}

/** Flip the viewer's upvote on one theme, before the server confirms it. */
function withUpvoteToggled(themes: ClubTheme[], themeId: string): ClubTheme[] {
  return themes.map((theme) =>
    theme.id === themeId
      ? {
          ...theme,
          userHasUpvoted: !theme.userHasUpvoted,
          upvoteCount: theme.upvoteCount + (theme.userHasUpvoted ? -1 : 1),
        }
      : theme
  );
}

/**
 * Keep rows where the reader first saw them, so a theme doesn't jump away
 * from under their finger when an upvote reorders the list. Themes suggested
 * since go on top, where the suggester sees theirs land.
 */
function useStableOrder(themes: ClubTheme[]): ClubTheme[] {
  const [order] = useState(() => themes.map((theme) => theme.id));
  const position = new Map(order.map((id, index) => [id, index]));
  return [...themes].sort(
    (a, b) => (position.get(a.id) ?? -1) - (position.get(b.id) ?? -1)
  );
}

/**
 * The themes members can still pick: upvote the ones you'd read, see who
 * suggested each and why, and delete your own.
 */
export function ThemeBallot({ themes }: ThemeBallotProps) {
  const upvote = useAction(toggleThemeUpvote);
  const remove = useAction(deleteTheme);
  const [optimisticThemes, toggleOptimistic] = useOptimistic(
    themes,
    withUpvoteToggled
  );
  const rows = useStableOrder(optimisticThemes);
  const leaderId = leadingThemeId(optimisticThemes);
  const [deleting, setDeleting] = useState<string | null>(null);

  function handleUpvote(themeId: string) {
    startTransition(async () => {
      toggleOptimistic(themeId);
      await upvote.run({ themeId });
    });
  }

  async function handleDelete(theme: ClubTheme) {
    if (!confirm(`Delete the theme "${theme.name}"?`)) return;
    setDeleting(theme.id);
    await remove.run({ themeId: theme.id });
    setDeleting(null);
  }

  const error = upvote.error ?? remove.error;

  return (
    <div className="space-y-3">
      {error && <Alert variant="destructive">{error}</Alert>}
      <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {rows.map((theme) => (
          <li key={theme.id} className="flex gap-3 p-4">
            <UpvoteButton
              theme={theme}
              onToggle={() => handleUpvote(theme.id)}
            />

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  {theme.id === leaderId && (
                    <Badge variant="active" className="mb-1">
                      Most wanted
                    </Badge>
                  )}
                  <h3 className="text-foreground text-base leading-snug font-bold break-words">
                    {theme.name}
                  </h3>
                </div>
                {theme.canDelete && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDelete(theme)}
                    disabled={deleting === theme.id}
                    className="text-muted-foreground hover:text-destructive -mt-1 -mr-2 size-9 shrink-0"
                    aria-label={`Delete ${theme.name}`}
                    title="Delete theme"
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                )}
              </div>

              {theme.pitch && (
                <p className="text-dark-700 text-sm whitespace-pre-line">
                  {theme.pitch}
                </p>
              )}

              {theme.submittedBy && (
                <p className="text-dark-500 flex items-center gap-1.5 text-xs">
                  <Avatar className="size-5">
                    {theme.submittedBy.image && (
                      <AvatarImage src={theme.submittedBy.image} alt="" />
                    )}
                    <AvatarFallback className="bg-sage-200 text-sage-800 text-[10px] font-bold">
                      {theme.submittedBy.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">
                    Suggested by {theme.submittedBy.name}
                  </span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The arrow and the count as one 44px-wide toggle. */
function UpvoteButton({
  theme,
  onToggle,
}: {
  theme: ClubTheme;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={theme.userHasUpvoted}
      aria-label={
        theme.userHasUpvoted
          ? `Remove your upvote from ${theme.name}, ${theme.upvoteCount} ${theme.upvoteCount === 1 ? "vote" : "votes"}`
          : `Upvote ${theme.name}, ${theme.upvoteCount} ${theme.upvoteCount === 1 ? "vote" : "votes"}`
      }
      className={cn(
        "flex h-14 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border text-sm font-bold transition-colors duration-150 motion-reduce:transition-none",
        theme.userHasUpvoted
          ? "border-rust-600 bg-rust-600 text-primary-foreground hover:bg-rust-700"
          : "border-dark-900/20 bg-card text-foreground hover:border-rust-600 hover:text-rust-700"
      )}
    >
      <ArrowUpIcon
        aria-hidden
        className={cn(
          "size-4 transition-transform duration-150 motion-reduce:transition-none",
          theme.userHasUpvoted && "-translate-y-0.5"
        )}
      />
      <span className="tabular-nums">{theme.upvoteCount}</span>
    </button>
  );
}
