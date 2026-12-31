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
  subtitle: null,
  authors: [author],
  editionTitles,
  editionCount,
});

const titlesOf = (books: Rankable[]) => books.map(({ title }) => title);

const trilogy = book("The New York Trilogy", "Paul Auster", 70);
const opera = book("Der Ritt der Walkuren", "Richard Wagner", 90);
const moonPalace = book("Moon Palace", "Paul Auster", 34);
const biography = book("Paul Auster", "Mark Brown", 2);

describe("rankBooks", () => {
  const sapiens = {
    ...book("Sapiens", "Yuval Noah Harari", 89),
    subtitle: "A Brief History of Humankind",
  };
  const summary = book(
    "Summary of Sapiens: A Brief History of Humankind",
    "BookNation",
    1
  );

  it.each([
    "Sapiens: A Brief History of Humankind",
    "sapiens a brief hist",
    "sapiens a brief history of humankind harari",
  ])("puts the book above its study guides for %j", (query) => {
    const found = { titles: [summary], everything: [sapiens, summary] };
    expect(rankBooks(query, found)).toEqual([sapiens, summary]);
  });

  it("takes what's before a colon as the title, when there's no subtitle to compare", () => {
    const quiet = book("Quiet", "Susan Cain", 60);
    const guide = book("Analysis of Quiet: The Power of Introverts", "R", 1);
    const found = { titles: [guide], everything: [guide, quiet] };
    expect(rankBooks("Quiet: The Power of Introverts", found)).toEqual([
      quiet,
      guide,
    ]);
    // A colon inside a title isn't one before a subtitle.
    const time = book("10:04", "Ben Lerner", 12);
    const ten = book("10", "Nobody", 50);
    expect(rankBooks("10:04", { titles: [ten, time] })[0]).toEqual(time);
  });

  it("keeps the title a reader typed when only the catalog has it", () => {
    const work = book("L'amica geniale", "Elena Ferrante", 60);
    const translated = { ...work, editionTitles: ["My Brilliant Friend"] };
    const found = { catalog: [translated], everything: [work] };
    expect(titlesOf(rankBooks("my brilliant friend", found))).toEqual([
      "My Brilliant Friend",
    ]);
  });

  it("doesn't match a subtitle alone", () => {
    const novel = { ...book("Trust", "Hernan Diaz", 40), subtitle: "A Novel" };
    const titled = book("A Novel Bookstore", "Laurence Cossé", 12);
    expect(rankBooks("a novel", { titles: [titled, novel] })[0]).toEqual(
      titled
    );
  });
});

describe("booksSoFar", () => {
  it("shows a well-known title at once, and adds the rest underneath", () => {
    const messiah = book("Dune Messiah", "Frank Herbert", 101);
    const dune = book("Dune", "Frank Herbert", 156);
    const study = book("Dune", "Nobody", 1);
    const titles = [study, dune];
    const everything = [messiah, dune];

    expect(titlesOf(booksSoFar("dune", { titles }, ["titles"]))).toEqual([
      "Dune",
    ]);
    const both = booksSoFar("dune", { catalog: [], titles, everything }, [
      "titles",
    ]);
    expect(both).toEqual([dune, study, messiah]);
  });

  it("never moves a book that was already showing", () => {
    const first = book("Emma", "Alexander McCall Smith", 12);
    const famous = book("Emma", "Jane Austen", 900);
    const early = booksSoFar("emma", { titles: [first] }, ["titles"]);
    expect(early).toEqual([first]);
    expect(
      booksSoFar(
        "emma",
        { catalog: [], titles: [first], everything: [famous] },
        ["titles"]
      )
    ).toEqual([first, famous]);
    // Ranked together, the famous one leads.
    expect(
      rankBooks("emma", { titles: [first], everything: [famous] })[0]
    ).toEqual(famous);
  });

  it("holds back an unrelated book until the title search answers", () => {
    const query = "New York Trilo";
    expect(booksSoFar(query, { everything: [opera] }, ["everything"])).toEqual(
      []
    );
    expect(
      booksSoFar(
        query,
        { catalog: [], everything: [opera], titles: [trilogy] },
        ["everything"]
      )
    ).toEqual([trilogy]);
  });

  it("stops at a lesser-known book that may belong first", () => {
    const novel = book("James", "Percival Everett", 8);
    const peach = book("James and the Giant Peach", "Roald Dahl", 167);
    const titles = [peach, novel];
    expect(booksSoFar("james", { titles }, ["titles"])).toEqual([]);
    expect(
      booksSoFar("james", { catalog: [], titles, everything: [] }, ["titles"])
    ).toEqual([novel, peach]);
  });

  it("trusts the catalog on a title typed exactly, however few its editions", () => {
    const novel = book("Orbital", "Samantha Harvey", 4);
    const catalog = [novel, book("Orbital Mechanics", "John Prussing", 2)];
    expect(booksSoFar("orbital", { catalog }, ["catalog"])).toEqual([novel]);
    expect(booksSoFar("orbita", { catalog }, ["catalog"])).toEqual([]);
  });

  it("shows an author's books at once, but not books about them", () => {
    const query = "paul auster";
    const everything = [trilogy, moonPalace];
    expect(booksSoFar(query, { titles: [biography] }, ["titles"])).toEqual([]);
    expect(booksSoFar(query, { everything }, ["everything"])).toEqual(
      everything
    );
  });

  it("shows whatever turned up once both have answered, however obscure", () => {
    const query = "paul auster";
    const found = { catalog: [], titles: [biography], everything: [] };
    expect(booksSoFar(query, found, ["everything"])).toEqual([biography]);
  });

  it("shows nothing before any answers", () => {
    expect(booksSoFar("dune", {}, [])).toEqual([]);
  });

  it("goes on to the next search's books when the first has none", () => {
    const dune = book("Dune", "Frank Herbert", 156);
    const found = { catalog: [], titles: [dune] };
    expect(booksSoFar("dune", found, ["catalog", "titles"])).toEqual([dune]);
  });

  it("keeps the catalog's books on top while and after the others answer", () => {
    const dune = book("Dune", "Frank Herbert", 40);
    const other = book("Dune", "Someone Else", 90);
    const early = { catalog: [dune], titles: [other] };
    expect(booksSoFar("dune", early, ["catalog", "titles"])).toEqual([dune]);
    const all = { ...early, everything: [other] };
    expect(
      booksSoFar("dune", all, ["catalog", "titles", "everything"])
    ).toEqual([dune, other]);
  });
});
