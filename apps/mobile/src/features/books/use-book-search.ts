import { findCandidates } from "@readers-choice/contract/books";
import {
  BOOK_SEARCHES,
  booksSoFar,
  type BookSearch,
} from "@readers-choice/core/book-ranking";
import { useOperationQuery } from "@/api/queries";

/**
 * Every search for a book at once, showing what the first finds while the
 * others run. Later books only ever go underneath.
 */
export function useBookSearch(query: string, enabled: boolean) {
  const searches = {
    catalog: useCandidates(query, "catalog", enabled),
    titles: useCandidates(query, "titles", enabled),
    everything: useCandidates(query, "everything", enabled),
  };
  const books = booksSoFar(
    query,
    {
      // One that failed found nothing, so the others' books all show.
      catalog: booksIn(searches.catalog),
      titles: booksIn(searches.titles),
      everything: booksIn(searches.everything),
    },
    BOOK_SEARCHES.filter((kind) => searches[kind].isSuccess).sort(
      (a, b) => searches[a].dataUpdatedAt - searches[b].dataUpdatedAt
    )
  );
  const all = Object.values(searches);
  return {
    books,
    searching: all.some(({ isPending }) => isPending),
    error: all.find(({ error }) => error)?.error ?? null,
  };
}

const useCandidates = (query: string, kind: BookSearch, enabled: boolean) =>
  useOperationQuery(findCandidates, { query, kind }, { enabled });

const booksIn = ({ isError, data }: ReturnType<typeof useCandidates>) =>
  isError ? [] : data?.books;
