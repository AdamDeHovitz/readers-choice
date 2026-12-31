import { describe, expect, it } from "vitest";
import { readCatalog, searchCatalog } from "./book-catalog";
import { formatCatalogLine, parseCatalogLine } from "./book-catalog-file";

/** Most read first, as the build writes it. */
const LINES = [
  "OL1W\tDune\t\tFrank Herbert\t11\t1965\t156\t",
  "OL2W\tBeloved\t\tToni Morrison\t12\t1987\t150\t",
  "OL3W\tQuiet\t\tSusan Cain\t\t2012\t60\t",
  "OL4W\tL'amica geniale\t\tElena Ferrante\t\t2011\t60\tMy Brilliant Friend",
  "OL5W\tL'étranger\t\tAlbert Camus\t\t1942\t400\tThe Stranger|The Outsider",
  "OL6W\tSapiens\tA Brief History of Humankind\tYuval Noah Harari\t\t2011\t89\t",
  "OL7W\tMiddlemarch\t\tGeorge Eliot\t\t1871\t900\t",
  "OL8W\tDune Messiah\t\tFrank Herbert\t\t1969\t101\t",
  "OL9W\tOn the Road\t\tJack Kerouac\t\t1957\t200\t",
  "OL10W\tThe Road\t\tCormac McCarthy\t\t2006\t90\t",
  "OL11W\tGood Omens\t\tTerry Pratchett|Neil Gaiman\t\t1990\t80\t",
];
const catalog = readCatalog(LINES.join("\n") + "\n");
const find = (query: string) =>
  searchCatalog(catalog, query).map(({ workId }) => workId);

describe("parseCatalogLine", () => {
  it("reads every field, and leaves out what's missing", () => {
    expect(parseCatalogLine(LINES[10])).toEqual({
      workId: "OL11W",
      title: "Good Omens",
      subtitle: null,
      authors: ["Terry Pratchett", "Neil Gaiman"],
      coverId: null,
      publishedYear: 1990,
      editionCount: 80,
      otherTitles: [],
    });
  });
});

describe("formatCatalogLine", () => {
  it.each(LINES)("writes back what was read: %s", (line) => {
    expect(formatCatalogLine(parseCatalogLine(line))).toBe(line);
  });

  it("takes separators out of the text", () => {
    const book = parseCatalogLine(LINES[0]);
    const line = formatCatalogLine({
      ...book,
      title: "Du\tne\n|",
      authors: ["A|B"],
    });
    expect(parseCatalogLine(line)).toEqual({
      ...book,
      title: "Du ne",
      authors: ["A B"],
    });
  });
});

describe("searchCatalog", () => {
  it.each([
    ["dune", ["OL1W", "OL8W"]],
    ["DUNE!", ["OL1W", "OL8W"]],
    ["dune mess", ["OL8W"]], // unfinished
    ["morrison beloved", ["OL2W"]],
    ["neil gaiman", ["OL11W"]],
    ["my brilliant fr", ["OL4W"]], // translated
    ["the outsider camus", ["OL5W"]],
    ["l'etranger", ["OL5W"]],
    ["sapiens a brief history", ["OL6W"]],
    ["the road", ["OL10W", "OL9W"]], // the exact title before one more read
    ["the road mccarthy", ["OL10W"]],
  ])("finds %j", (query, ids) => {
    expect(find(query)).toEqual(ids);
  });

  it("takes what's before a colon as the title", () => {
    expect(find("Quiet: The Power of Introverts")).toEqual(["OL3W"]);
  });

  it.each([
    ["middlmarch", "OL7W"],
    ["my briliant freind", "OL4W"],
  ])("forgives the spelling of %j", (query, id) => {
    expect(find(query)[0]).toBe(id);
  });

  it.each(["", " ?! ", "zzxqv blorptang", "xyz"])(
    "finds nothing for %j",
    (query) => {
      expect(find(query)).toEqual([]);
    }
  );
});
