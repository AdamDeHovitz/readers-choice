import Image from "next/image";
import { Alert } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  BookReader,
  ClubRankingBook,
} from "@readers-choice/contract/rankings";

interface BookReadersDialogProps {
  /** The book to show, or null while closed. */
  book: ClubRankingBook | null;
  /** Null until they've loaded. */
  readers: BookReader[] | null;
  error: string | null;
  onClose: () => void;
}

/** Where each member ranked one book. */
export function BookReadersDialog({
  book,
  readers,
  error,
  onClose,
}: BookReadersDialogProps) {
  return (
    <Dialog open={book !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-inria text-dark-900">
            Individual Rankings
          </DialogTitle>
          {book && (
            <div className="border-border mt-3 flex gap-3 border-b pb-3">
              {book.coverUrl && (
                <Image
                  src={book.coverUrl}
                  alt={book.title}
                  width={60}
                  height={90}
                  className="rounded object-cover shadow-sm"
                />
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-dark-900 text-base font-semibold">
                  {book.title}
                </h3>
                <p className="text-dark-600 text-sm">{book.author}</p>
              </div>
            </div>
          )}
        </DialogHeader>

        <div className="mt-4">
          {error ? (
            <Alert variant="destructive">{error}</Alert>
          ) : (
            <Readers readers={readers} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Readers({ readers }: { readers: BookReader[] | null }) {
  if (!readers || readers.length === 0) {
    return (
      <div className="text-dark-500 py-8 text-center">
        {readers
          ? "No members have ranked this book yet."
          : "Loading rankings..."}
      </div>
    );
  }
  return (
    <div className="max-h-96 space-y-3 overflow-y-auto">
      {readers.map((reader) => (
        <div
          key={reader.userId}
          className="bg-cream-100 border-border flex items-center gap-3 rounded-lg border p-3"
        >
          <Avatar className="h-10 w-10">
            <AvatarImage src={reader.avatarUrl ?? undefined} />
            <AvatarFallback className="bg-sage-200 text-dark-900 font-medium">
              {reader.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <p className="text-dark-900 min-w-0 flex-1 truncate font-medium">
            {reader.name}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-dark-500 text-sm">Ranked:</span>
            <span className="font-inria text-dark-900 text-lg font-bold">
              #{reader.rank}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
