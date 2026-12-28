import { findCandidates } from "@readers-choice/contract/books";
import { booksSoFar } from "@readers-choice/core/book-ranking";
import { useOperationQuery } from "@/api/queries";

/**
 * Both searches for a book at once, showing what the first finds while the
 * other runs. Later books only ever go underneath.
 */
export function useBookSearch(query: string, enabled: boolean) {
  const options = { enabled };
  const titles = useOperationQuery(
    findCandidates,
    { query, kind: "titles" },
    options
  );
  const everything = useOperationQuery(
    findCandidates,
    { query, kind: "everything" },
    options
  );

  const books = booksSoFar(
    query,
    {
      // One that failed found nothing, so the other's books all show.
      titles: titles.isError ? [] : titles.data?.books,
      everything: everything.isError ? [] : everything.data?.books,
    },
    firstToAnswer(titles, everything)
  );
  return {
    books,
    searching: titles.isPending || everything.isPending,
    error: titles.error ?? everything.error,
  };
}

interface Answer {
  isSuccess: boolean;
  dataUpdatedAt: number;
}

function firstToAnswer(titles: Answer, everything: Answer) {
  if (!titles.isSuccess && !everything.isSuccess) return null;
  if (!everything.isSuccess) return "titles";
  if (!titles.isSuccess) return "everything";
  if (titles.dataUpdatedAt === everything.dataUpdatedAt) return null;
  return titles.dataUpdatedAt < everything.dataUpdatedAt
    ? "titles"
    : "everything";
}
