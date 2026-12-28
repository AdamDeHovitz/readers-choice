import { describe, expect, it } from "vitest";
import { booksSoFar, rankBooks, type Rankable } from "./book-ranking";

const book = (
  title: string,
  author: string,
  editionCount: number,
  editionTitles: string[] = []
): Rankable => ({
  externalId: `${title} / ${author}`,
  title,
  authors: [author],
  editionTitles,
  editionCount,
});

const titlesOf = (books: Rankable[]) => books.map(({ title }) => title);

const trilogy = book("The New York Trilogy", "Paul Auster", 70);
const opera = book("Der Ritt der Walkuren", "Richard Wagner", 90);
const moonPalace = book("Moon Palace", "Paul Auster", 34);
const biography = book("Paul Auster", "Mark Brown", 2);

describe("booksSoFar", () => {
  it("shows a well-known title at once, and adds the rest underneath", () => {
    const messiah = book("Dune Messiah", "Frank Herbert", 101);
    const dune = book("Dune", "Frank Herbert", 156);
    const study = book("Dune", "Nobody", 1);
    const titles = [study, dune];
    const everything = [messiah, dune];

    expect(titlesOf(booksSoFar("dune", { titles }, "titles"))).toEqual([
      "Dune",
    ]);
    const both = booksSoFar("dune", { titles, everything }, "titles");
    expect(both).toEqual([dune, study, messiah]);
  });

  it("never moves a book that was already showing", () => {
    const first = book("Emma", "Alexander McCall Smith", 12);
    const famous = book("Emma", "Jane Austen", 900);
    const early = booksSoFar("emma", { titles: [first] }, "titles");
    expect(early).toEqual([first]);
    expect(
      booksSoFar("emma", { titles: [first], everything: [famous] }, "titles")
    ).toEqual([first, famous]);
    // Ranked together, the famous one leads.
    expect(
      rankBooks("emma", { titles: [first], everything: [famous] })[0]
    ).toEqual(famous);
  });

  it("holds back an unrelated book until the title search answers", () => {
    const query = "New York Trilo";
    expect(booksSoFar(query, { everything: [opera] }, "everything")).toEqual(
      []
    );
    expect(
      booksSoFar(
        query,
        { everything: [opera], titles: [trilogy] },
        "everything"
      )
    ).toEqual([trilogy]);
  });

  it("stops at a lesser-known book that may belong first", () => {
    const novel = book("James", "Percival Everett", 8);
    const peach = book("James and the Giant Peach", "Roald Dahl", 167);
    const titles = [peach, novel];
    expect(booksSoFar("james", { titles }, "titles")).toEqual([]);
    expect(booksSoFar("james", { titles, everything: [] }, "titles")).toEqual([
      novel,
      peach,
    ]);
  });

  it("shows an author's books at once, but not books about them", () => {
    const query = "paul auster";
    const everything = [trilogy, moonPalace];
    expect(booksSoFar(query, { titles: [biography] }, "titles")).toEqual([]);
    expect(booksSoFar(query, { everything }, "everything")).toEqual(everything);
  });

  it("shows whatever turned up once both have answered, however obscure", () => {
    const query = "paul auster";
    const found = { titles: [biography], everything: [] };
    expect(booksSoFar(query, found, "everything")).toEqual([biography]);
  });

  it("shows nothing before either answers, and both in rank order together", () => {
    expect(booksSoFar("dune", {}, null)).toEqual([]);
    const found = { titles: [biography], everything: [trilogy, moonPalace] };
    expect(booksSoFar("paul auster", found, null)).toEqual(
      rankBooks("paul auster", found)
    );
  });
});
