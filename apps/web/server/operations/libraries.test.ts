import { afterEach, describe, expect, it, vi } from "vitest";
import { keys } from "@readers-choice/contract/keys";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import * as libraries from "./libraries";

const MEETING = "44444444-0000-4000-8000-000000000001";
const OPTION = "55555555-0000-4000-8000-000000000001";

function viewerWith(results: Parameters<typeof fakeDb>[0]) {
  const fake = fakeDb(results);
  return { viewer: { userId: "user", name: "Me", db: fake.db }, ...fake };
}

/** Stand in for OverDrive. */
function overdrive(respond: (url: string) => Response) {
  const fetch = vi.fn(async (url: string | URL) => respond(String(url)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const saved = { data: [{ library_key: "nypl", name: "New York Public" }] };

describe("searchLibraries", () => {
  it("doesn't search for a single letter", async () => {
    const fetch = overdrive(() => Response.json({}));
    const { viewer, calls } = viewerWith([]);
    const { result } = await executeOperation(
      libraries.searchLibraries,
      viewer,
      { query: " b " }
    );
    expect(result).toEqual({ success: true, data: { libraries: [] } });
    expect(calls).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("stops asking Libby once the user is over the limit", async () => {
    const fetch = overdrive(() => Response.json({}));
    const { viewer } = viewerWith([{ data: false }]);
    const { result } = await executeOperation(
      libraries.searchLibraries,
      viewer,
      { query: "brooklyn" }
    );
    expect(result).toMatchObject({
      error: "Too many searches. Try again in a minute.",
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("saveMyLibraries", () => {
  const save = (
    viewer: ReturnType<typeof viewerWith>["viewer"],
    ...libraryKeys: string[]
  ) =>
    executeOperation(libraries.saveMyLibraries, viewer, { keys: libraryKeys });

  it("refuses keys that aren't libraries', and too many", async () => {
    const { viewer, calls } = viewerWith([]);
    expect((await save(viewer, "../etc")).result).toMatchObject({
      error: "Please choose libraries from the search results.",
    });
    expect((await save(viewer, ..."abcdef")).result).toMatchObject({
      error: "You can add up to 5 libraries.",
    });
    expect(calls).toHaveLength(0);
  });

  it("saves OverDrive's name for a new library, once each", async () => {
    overdrive(() => Response.json({ name: "Brooklyn Public", status: "Live" }));
    const { viewer, calls } = viewerWith([saved, {}]);
    const { result, invalidated } = await save(
      viewer,
      "nypl",
      "brooklyn",
      "nypl"
    );
    expect(result).toMatchObject({ success: true });
    expect(calls[1][0]).toContain(
      JSON.stringify([
        { key: "nypl", name: "New York Public" },
        { key: "brooklyn", name: "Brooklyn Public" },
      ])
    );
    expect(invalidated).toEqual([keys.myLibraries()]);
  });

  it("changes nothing if a library isn't on Libby", async () => {
    overdrive(() => new Response(null, { status: 404 }));
    const { viewer, calls } = viewerWith([saved]);
    expect((await save(viewer, "nowhere")).result).toMatchObject({
      error: "One of those libraries isn't available on Libby.",
    });
    expect(calls).toHaveLength(1);
  });
});

describe("getMeetingAvailability", () => {
  const meeting = {
    data: {
      id: MEETING,
      book_club_id: "club",
      nomination_deadline: null,
      voting_deadline: null,
      is_finalized: false,
      meeting_date: "2099-01-01T00:00:00Z",
    },
  };

  it("refuses non-members before reading the books", async () => {
    const { viewer, calls } = viewerWith([meeting, { data: null }]);
    const { result } = await executeOperation(
      libraries.getMeetingAvailability,
      viewer,
      { meetingId: MEETING }
    );
    expect(result).toMatchObject({ success: false, code: "refused" });
    expect(calls).toHaveLength(2);
  });

  it("links to the catalog when OverDrive is down", async () => {
    overdrive(() => {
      throw new Error("down");
    });
    const { viewer } = viewerWith([
      meeting,
      { data: { is_admin: false } },
      saved,
      { data: [{ id: OPTION, books: { title: "Dune", author: "Herbert" } }] },
    ]);
    const { result } = await executeOperation(
      libraries.getMeetingAvailability,
      viewer,
      { meetingId: MEETING }
    );
    expect(result).toEqual({
      success: true,
      data: {
        books: [
          {
            bookOptionId: OPTION,
            libraries: [
              {
                library: { key: "nypl", name: "New York Public" },
                formats: [],
                searchUrl:
                  "https://nypl.overdrive.com/search?query=Dune%20Herbert",
              },
            ],
          },
        ],
      },
    });
  });
});
