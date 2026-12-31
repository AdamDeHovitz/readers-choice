"use client";

import { useEffect, useState } from "react";
import { findCandidates } from "@readers-choice/contract/books";
import { createOperationClient } from "@readers-choice/contract/client";
import type { OutputOf } from "@readers-choice/contract/operation";
import {
  BOOK_SEARCHES,
  booksSoFar,
  type BookSearch,
  type Found,
} from "@readers-choice/core/book-ranking";

const MIN_LENGTH = 2;
const DELAY_MS = 250;

/**
 * This site's own API, not a server action: Next.js runs those one at a time,
 * so these searches, and the next one typed, would wait in line.
 */
const api = createOperationClient({ baseUrl: "" });

interface Search {
  query: string;
  found: Found<OutputOf<typeof findCandidates>["books"][number]>;
  /** The searches that answered, in the order they did. */
  answered: BookSearch[];
  /** What the last one to fail said. */
  error: string | null;
}

const startOf = (query: string): Search => ({
  query,
  found: {},
  answered: [],
  error: null,
});

/**
 * Every search for a book at once, after a pause in typing, showing what the
 * first finds while the others run. Later books only ever go underneath.
 */
export function useBookSearch(typed: string) {
  const [search, setSearch] = useState(() => startOf(""));
  const query = typed.trim();
  const active = query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    async function ask(kind: BookSearch) {
      const answer = await api.call(findCandidates, { query, kind });
      if (cancelled) return;
      setSearch(({ found, answered, error }) => ({
        query,
        // One that failed found nothing, so the others' books all show.
        found: { ...found, [kind]: answer.success ? answer.data.books : [] },
        answered: [...answered, kind],
        error: answer.success ? error : answer.error,
      }));
    }
    const timer = setTimeout(() => {
      setSearch(startOf(query));
      for (const kind of BOOK_SEARCHES) void ask(kind);
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, query]);

  const { found, answered, error } =
    active && search.query === query ? search : startOf(query);
  const books = booksSoFar(query, found, answered);
  const searching = active && answered.length < BOOK_SEARCHES.length;
  const empty = active && !searching && books.length === 0;
  return {
    books,
    searching,
    /** Set only when there's nothing else to show. */
    error: empty ? error : null,
    foundNothing: empty && !error,
  };
}
