import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const readFile = vi.hoisted(() => vi.fn());
vi.mock("node:fs/promises", () => ({ readFile }));

const LINES =
  "OL1W\tDune\t\tFrank Herbert\t11\t1965\t156\t\n" +
  "OL2W\tUntitled\t\t\t\t\t1\t\n";

/** A fresh copy, since the module keeps the catalog it read. */
const load = async () => (await import("./book-catalog")).findInCatalog;

beforeEach(() => {
  vi.resetModules();
  readFile.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("findInCatalog", () => {
  it("answers as an Open Library search does, reading the file once", async () => {
    readFile.mockResolvedValue(gzipSync(LINES));
    const findInCatalog = await load();
    expect(await findInCatalog("dune")).toMatchObject([
      {
        externalId: "OL1W",
        externalSource: "open_library",
        title: "Dune",
        author: "Frank Herbert",
        coverUrl: "https://covers.openlibrary.org/b/id/11-M.jpg",
        publishedYear: 1965,
        editionCount: 156,
      },
    ]);
    const [untitled] = await findInCatalog("untitled");
    expect(untitled.author).toBe("Unknown Author");
    expect(untitled.coverUrl).toBeUndefined();
    expect(readFile).toHaveBeenCalledTimes(1);
  });

  it("finds nothing, and logs why, when the file can't be read", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    readFile.mockRejectedValue(new Error("ENOENT"));
    const findInCatalog = await load();
    expect(await findInCatalog("dune")).toEqual([]);
    expect(log).toHaveBeenCalled();
  });
});
