"use client";

import { useEffect, useState } from "react";
import { findCandidates } from "@readers-choice/contract/books";
import { createOperationClient } from "@readers-choice/contract/client";
import type { OutputOf } from "@readers-choice/contract/operation";
import type { ActionResult } from "@readers-choice/contract/result";
import { booksSoFar } from "@readers-choice/core/book-ranking";
import type { BookSearchKind } from "@readers-choice/core/open-library";

const MIN_LENGTH = 2;
const DELAY_MS = 250;
const KINDS: BookSearchKind[] = ["titles", "everything"];

/**
 * This site's own API, not a server action: Next.js runs those one at a time,
 * so the two searches, and the next one typed, would wait in line.
 */
const api = createOperationClient({ baseUrl: "" });

type Answer = ActionResult<OutputOf<typeof findCandidates>>;

interface Search {
  query: string;
  answers: Partial<Record<BookSearchKind, Answer>>;
  /** The search that found books first; what it showed stays on top. */
  first: BookSearchKind | null;
}

const startOf = (query: string): Search => ({
  query,
  answers: {},
  first: null,
});

/** One that failed found nothing, so the other's books all show. */
const booksIn = (answer: Answer | undefined) =>
  answer && (answer.success ? answer.data.books : []);

/**
 * Both searches for a book at once, after a pause in typing, showing what the
 * first finds while the other runs. Later books only ever go underneath.
 */
export function useBookSearch(typed: string) {
  const [search, setSearch] = useState(() => startOf(""));
  const query = typed.trim();
  const active = query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    async function ask(kind: BookSearchKind) {
      const answer = await api.call(findCandidates, { query, kind });
      if (cancelled) return;
      setSearch(({ answers, first }) => ({
        query,
        answers: { ...answers, [kind]: answer },
        first: first ?? (answer.success ? kind : null),
      }));
    }
    const timer = setTimeout(() => {
      setSearch(startOf(query));
      for (const kind of KINDS) void ask(kind);
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, query]);

  const { answers, first } =
    active && search.query === query ? search : startOf(query);
  const { titles, everything } = answers;
  const books = booksSoFar(
    query,
    { titles: booksIn(titles), everything: booksIn(everything) },
    first
  );
  const failed = [titles, everything].find(
    (answer) => answer?.success === false
  );
  const searching = active && !(titles && everything);
  return {
    books,
    searching,
    /** Set only when there's nothing else to show. */
    error:
      !searching && books.length === 0 && failed?.success === false
        ? failed.error
        : null,
    foundNothing: active && !searching && !failed && books.length === 0,
  };
}
