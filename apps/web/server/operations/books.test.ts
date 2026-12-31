import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as books from "./books";
import { mcpOperations } from "./index";

afterEach(() => vi.unstubAllGlobals());

describe("findCandidates", () => {
  const viewer: Viewer = { userId: "me", name: "Me", db: fakeDb([]).db };

  it("runs only the search asked for, with what ranking needs", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        docs: [
          { key: "/works/OL1W", title: "Dune", author_name: ["Frank Herbert"] },
        ],
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = await executeOperation(books.findCandidates, viewer, {
      query: "dune",
      kind: "titles",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain("title_suggest");
    expect(result).toMatchObject({
      success: true,
      data: {
        books: [
          {
            externalId: "OL1W",
            author: "Frank Herbert",
            subtitle: null,
            authors: ["Frank Herbert"],
            coverUrl: null,
            editionTitles: [],
            editionCount: 0,
          },
        ],
      },
    });
  });

  it("says so when Open Library fails, as a refusal the app won't retry", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({}, { status: 503 }))
    );
    const { result } = await executeOperation(books.findCandidates, viewer, {
      query: "dune",
      kind: "titles",
    });
    expect(result).toEqual({
      success: false,
      error: "Open Library isn't answering. Try again in a moment.",
      code: "refused",
    });
  });

  it("isn't offered to AI apps, which have books.search", () => {
    const names = mcpOperations.map(({ contract }) => contract.name);
    expect(names).toContain("books.search");
    expect(names).not.toContain("books.candidates");
  });
});

describe("searchBooks", () => {
  const viewer: Viewer = { userId: "me", name: "Me", db: fakeDb([]).db };

  it("answers with the books alone, ranked, without what ranking needed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          docs: [
            { key: "/works/OL2W", title: "Dune Messiah", edition_count: 100 },
            { key: "/works/OL1W", title: "Dune", edition_count: 150 },
          ],
        })
      )
    );
    const { result } = await executeOperation(books.searchBooks, viewer, {
      query: "dune",
    });
    expect(result).toMatchObject({
      success: true,
      data: { books: [{ externalId: "OL1W" }, { externalId: "OL2W" }] },
    });
    expect(JSON.stringify(result)).not.toContain("editionCount");
  });
});
