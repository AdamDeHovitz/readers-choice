import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Moves a book into or out of a ranking. Phones show only the icon, to leave
 * the title room.
 */
export function RankingRowButton({
  action,
  label,
  bookTitle,
  onClick,
}: {
  action: "add" | "remove";
  label: string;
  bookTitle: string;
  onClick: () => void;
}) {
  const Icon = action === "add" ? PlusIcon : XIcon;
  return (
    <Button
      variant="outline"
      onClick={onClick}
      title={label}
      className="px-0 max-sm:w-11 sm:h-9 sm:rounded-lg sm:px-3"
    >
      <Icon aria-hidden className="sm:hidden" />
      <span className="sr-only sm:not-sr-only">{label}</span>
      <span className="sr-only">: {bookTitle}</span>
    </Button>
  );
}
