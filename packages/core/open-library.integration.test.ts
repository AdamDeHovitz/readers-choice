/**
 * Live checks against the real Open Library API. Excluded from the default
 * run; use `npm run test:integration`. Unit tests with recorded fixtures live
 * in open-library.test.ts.
 */
import { describe, it, expect } from "vitest";
import { getWork, searchBooks, type BookSearchResult } from "./open-library";

/** [query, title substring, author substring] — the book that should rank first. */
const FIRST_RESULT: [string, string, string][] = [
  ["the disappearers", "disappearers", "marlon james"],
  ["disappearers", "disappearers", "marlon james"],
  ["the disappearers marlon james", "disappearers", "marlon james"],
  ["dune", "dune", "frank herbert"],
  ["dune frank herbert", "dune", "frank herbert"],
  ["project hail mary", "project hail mary", "weir"],
  ["the art of fielding", "art of fielding", "harbach"],
  ["art of fielding", "art of fielding", "harbach"],
  ["to kill a mockingbird", "mockingbird", "harper lee"],
  ["my brilliant friend", "brilliant friend", "ferrante"],
  ["beloved", "beloved", "morrison"],
  ["james", "james", "everett"],
  ["james percival everett", "james", "everett"],
  ["piranesi", "piranesi", "susanna clarke"],
  ["demon copperhead", "demon copperhead", "kingsolver"],
  ["the covenant of water", "covenant of water", "verghese"],
  ["intermezzo sally rooney", "intermezzo", "rooney"],
  ["orbital", "orbital", "samantha harvey"],
  ["the overstory", "overstory", "powers"],
  ["one hundred years of solitude", "solitude", "garc"],
  ["pachinko", "pachinko", "min jin lee"],
  ["the remains of the day", "remains of the day", "ishiguro"],
  ["lincoln in the bardo", "bardo", "saunders"],
  ["tomorrow and tomorrow and tomorrow", "tomorrow, and tomorrow", "zevin"],
  ["the god of small things", "god of small things", "arundhati roy"],
  ["kafka on the shore", "kafka on the shore", ""], // author is listed as 村上春樹
  ["the bee sting", "bee sting", "paul murray"],
  ["prophet song", "prophet song", "paul lynch"],
  ["north woods", "north woods", "daniel mason"],
  // Open Library has titled Orwell's work both "Nineteen Eighty-Four" and
  // "1984", so only the author is checked.
  ["1984", "", "george orwell"],
  ["marlon james", "", "marlon james"], // author only
  // Partly typed.
  ["New York Trilo", "new york trilogy", "auster"],
  ["the disappe", "disappe", ""],
  ["harry potter and the ord", "order of the phoenix", "rowling"],
  ["to kill a mock", "mockingbird", "harper lee"],
  ["the overst", "overstory", "powers"],
  ["war and pea", "war and peace", ""],
  ["sophie’s cho", "sophie's choice", "styron"],
  ["9780571152230", "new york trilogy", "auster"], // ISBN
  // Punctuation that is query syntax to Open Library.
  ["Trust / Hernan Diaz", "trust", "az"], // listed as "Hernán Díaz"
  ["10:04 ben lerner", "10:04", "ben lerner"],
  ["J.R.R. Tolkien", "", "tolkien"],
  // Typed with a subtitle, which study guides have in their titles.
  ["Sapiens: A Brief History of Humankind", "sapiens", "harari"],
  [
    "Quiet: The Power of Introverts in a World That Can't Stop Talking",
    "quiet",
    "susan cain",
  ],
  [
    "Bad Blood: Secrets and Lies in a Silicon Valley Startup",
    "bad blood",
    "carreyrou",
  ],
  ["It", "it", "stephen king"], // too short for the general search
];

const isBook = (book: BookSearchResult, title: string, author: string) =>
  book.title.toLowerCase().includes(title) &&
  book.author.toLowerCase().includes(author);

describe("searchBooks (live Open Library)", { timeout: 20000 }, () => {
  it.each(FIRST_RESULT)(
    "ranks the right book first for %j",
    async (query, title, author) => {
      const results = await searchBooks(query);
      expect(results.length).toBeGreaterThan(0);
      expect(
        isBook(results[0], title, author),
        results.map((b) => `${b.title} / ${b.author}`).join("\n")
      ).toBe(true);
    }
  );

  it("returns at most 5 distinct works", async () => {
    const results = await searchBooks("harry potter");
    expect(results.length).toBeLessThanOrEqual(5);
    expect(new Set(results.map((b) => b.id)).size).toBe(results.length);
  });
});

describe("getWork (live Open Library)", { timeout: 20000 }, () => {
  it.each([
    "one hundred years of solitude", // an edition's title, not the work's
    "a man called ove", // likewise, with an oddly titled edition first
    "my brilliant friend",
    "tomorrow and tomorrow and tomorrow",
    "1984",
    "piranesi",
  ])("finds the same book search showed for %j", async (query) => {
    const [found] = await searchBooks(query);
    expect(await getWork(found.externalId, found.title)).toEqual({
      ...found,
      // Search doesn't fetch these.
      isbn: expect.anything(),
      pageCount: expect.anything(),
    });
  });

  it("ignores a made-up title", async () => {
    const work = await getWork("OL27448W", "Totally Fake Title");
    expect(work?.title).toBe("The Lord of the Rings");
  });
});
