import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  readCatalog,
  searchCatalog,
  toRankable,
} from "@readers-choice/core/book-catalog";
import { rankBooks } from "@readers-choice/core/book-ranking";

/**
 * Searches the real catalog, so that a rebuild from a bad dump can't ship
 * (.github/workflows/book-catalog.yml). If a good rebuild fails on one title,
 * look at what Open Library changed about it before you change the title here.
 */
const file = path.join(import.meta.dirname, "book-catalog.tsv.gz");
const catalog = readCatalog(gunzipSync(readFileSync(file)).toString("utf8"));

describe("the book catalog", () => {
  it.each([
    ["pride and prejudice", "Jane Austen"],
    ["the great gatsby", "F. Scott Fitzgerald"],
    ["to kill a mockingbird", "Harper Lee"],
    ["beloved", "Toni Morrison"],
    ["middlemarch", "George Eliot"],
    ["anna karenina", "Leo Tolstoy"],
    ["one hundred years of solitude", "Gabriel García Márquez"],
    ["my brilliant friend", "Elena Ferrante"],
    ["the left hand of darkness", "Ursula K. Le Guin"],
    ["dune", "Frank Herbert"],
    ["the road", "Cormac McCarthy"],
    ["pachinko", "Min Jin Lee"],
    ["the overstory", "Richard Powers"],
    ["orbital", "Samantha Harvey"],
    ["braiding sweetgrass", "Robin Wall Kimmerer"],
    ["sapiens", "Harari"],
    ["middlmarch", "George Eliot"], // misspelled
  ])("puts the right book first for %j", (query, author) => {
    const books = searchCatalog(catalog, query).map(toRankable);
    const [first] = rankBooks(query, { catalog: books });
    expect(first?.authors.join(", ")).toContain(author);
  });
});
