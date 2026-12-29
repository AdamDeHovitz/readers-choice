import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getWork,
  getWorkDescription,
  type BookSearchResult,
} from "@readers-choice/core/open-library";
import { fakeDb } from "@/test/fake-db";
import { saveBook } from "./books";

vi.mock("@readers-choice/core/open-library", () => ({
  getWork: vi.fn(),
  getWorkDescription: vi.fn(),
}));

const book: BookSearchResult = {
  id: "OL1W",
  title: "Piranesi",
  author: "Susanna Clarke",
  externalId: "OL1W",
  externalSource: "open_library",
  isbn: "9781635575637",
  pageCount: 272,
};

beforeEach(() => {
  vi.mocked(getWork).mockReset().mockResolvedValue(book);
  vi.mocked(getWorkDescription).mockReset().mockResolvedValue("A house.");
});

describe("saveBook", () => {
  it("rejects ids that aren't Open Library work ids, without querying", async () => {
    const { db, calls } = fakeDb([]);
    for (const externalId of ["OL1M", "../x", ""]) {
      await expect(saveBook(db, { ...book, externalId })).rejects.toThrow(
        "Invalid book"
      );
    }
    expect(calls).toHaveLength(0);
  });

  it("returns the existing row for a known work", async () => {
    const { db } = fakeDb([{ data: { id: "existing" } }]);
    expect(await saveBook(db, book)).toBe("existing");
  });

  it("stores Open Library's details, not the client's", async () => {
    const { db, calls } = fakeDb([{ data: null }, { data: { id: "new" } }]);
    const forged = {
      ...book,
      author: "Mallory",
      coverUrl: "https://evil.test/x.jpg",
      pageCount: -1,
    };
    expect(await saveBook(db, forged)).toBe("new");
    expect(getWork).toHaveBeenCalledWith("OL1W", "Piranesi");
    const insert = calls[1].join(" ");
    expect(insert).toContain('"author":"Susanna Clarke"');
    expect(insert).toContain('"description":"A house."');
    expect(insert).toContain('"isbn":"9781635575637"');
    expect(insert).toContain('"page_count":272');
    expect(insert).not.toMatch(/Mallory|evil|-1/);
  });

  it("saves nothing when Open Library doesn't know the work", async () => {
    vi.mocked(getWork).mockResolvedValue(null);
    const { db, calls } = fakeDb([{ data: null }]);
    await expect(saveBook(db, book)).rejects.toThrow("Couldn't look up");
    expect(calls).toHaveLength(1);
  });

  it("uses the row another reader saved at the same moment", async () => {
    const { db } = fakeDb([
      { data: null },
      { error: { code: "23505", message: "duplicate key" } },
      { data: { id: "theirs" } },
    ]);
    expect(await saveBook(db, book)).toBe("theirs");
  });
});
