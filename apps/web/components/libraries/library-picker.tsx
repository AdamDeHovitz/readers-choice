"use client";

import { useId, useState } from "react";
import {
  addLibrary,
  removeLibrary,
  searchLibraries,
} from "@/app/actions/libraries";
import { useAction } from "@/hooks/use-action";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import type { ActionResult } from "@readers-choice/contract/result";
import {
  MAX_LIBRARIES,
  type Library,
  type LibrarySearchResult,
} from "@readers-choice/core/libraries/overdrive";
import { LibraryIcon, SearchIcon, XIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** One stable function, as useDebouncedSearch needs. */
async function search(
  query: string
): Promise<ActionResult<LibrarySearchResult[]>> {
  const result = await searchLibraries({ query });
  return result.success ? { ...result, data: result.data.libraries } : result;
}

interface LibraryPickerProps {
  initialLibraries: Library[];
}

export function LibraryPicker({ initialLibraries }: LibraryPickerProps) {
  const inputId = useId();
  const [libraries, setLibraries] = useState(initialLibraries);
  const [query, setQuery] = useState("");
  const found = useDebouncedSearch(query, search);
  const adding = useAction(addLibrary);
  const removing = useAction(removeLibrary);
  const saving = adding.pending || removing.pending;
  const searching = found.searching;
  const error = adding.error ?? removing.error ?? found.error;

  const trimmed = query.trim();
  const full = libraries.length >= MAX_LIBRARIES;

  /** Show the new list immediately; restore the old one if saving fails. */
  async function change(
    next: Library[],
    save: () => Promise<ActionResult<void>>
  ) {
    const previous = libraries;
    setLibraries(next);
    const result = await save();
    if (!result.success) setLibraries(previous);
  }

  function add({ key, name }: LibrarySearchResult) {
    if (full || libraries.some((saved) => saved.key === key)) return;
    removing.reset();
    void change([...libraries, { key, name }], () => adding.run({ key }));
    setQuery("");
  }

  function remove({ key }: Library) {
    adding.reset();
    void change(
      libraries.filter((saved) => saved.key !== key),
      () => removing.run({ key })
    );
  }

  const visibleResults = found.results;

  return (
    <div className="font-inria space-y-5">
      <div>
        <h3 className="text-dark-900 text-sm font-bold">Your libraries</h3>
        {libraries.length > 0 ? (
          <ul
            className="border-border divide-border bg-card mt-2 divide-y overflow-hidden rounded-lg border"
            aria-label="Your libraries"
          >
            {libraries.map((library) => (
              <li
                key={library.key}
                className="flex items-center gap-3 px-3 py-2.5"
              >
                <LibraryIcon
                  className="text-sage-700 size-4 shrink-0"
                  aria-hidden
                />
                <span className="text-dark-900 flex-1 text-sm">
                  {library.name}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => remove(library)}
                  disabled={saving}
                  aria-label={`Remove ${library.name}`}
                  className="text-subtle-foreground hover:text-rust-600 h-8 px-2"
                >
                  <XIcon className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-dark-900/15 text-subtle-foreground bg-card mt-2 rounded-lg border border-dashed px-3 py-4 text-center text-sm">
            No libraries yet. Search below to add one.
          </p>
        )}
      </div>

      {full ? (
        <p className="text-subtle-foreground text-xs">
          You can add up to {MAX_LIBRARIES} libraries. Remove one to add
          another.
        </p>
      ) : (
        <div>
          <Label htmlFor={inputId} className="text-dark-900 text-sm font-bold">
            Add a library
          </Label>
          <div className="relative mt-2">
            <SearchIcon
              className="text-subtle-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              id={inputId}
              type="search"
              maxLength={100}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Library name, city, or ZIP code"
              autoComplete="off"
              className="bg-card h-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
            />
          </div>
          {searching && (
            <p className="text-subtle-foreground mt-2 text-xs" role="status">
              Searching…
            </p>
          )}
          {!searching && visibleResults.length > 0 && (
            <ul
              className="border-border divide-border bg-card mt-2 divide-y overflow-hidden rounded-lg border"
              aria-label="Matching libraries"
            >
              {visibleResults.map((result) => {
                const added = libraries.some(
                  (library) => library.key === result.key
                );
                return (
                  <li
                    key={result.key}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-dark-900 truncate text-sm">
                        {result.name}
                      </p>
                      <p className="text-subtle-foreground truncate text-xs">
                        {[result.type, result.location]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => add(result)}
                      disabled={added || saving}
                      aria-label={`Add ${result.name}`}
                    >
                      {added ? "Added" : "Add"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {!searching &&
            trimmed.length >= 2 &&
            visibleResults.length === 0 &&
            !error && (
              <p className="text-subtle-foreground mt-2 text-xs">
                No libraries found. Try a city or ZIP code.
              </p>
            )}
        </div>
      )}

      {error && <Alert variant="destructive">{error}</Alert>}
    </div>
  );
}
