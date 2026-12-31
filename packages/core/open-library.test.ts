/**
 * Unit tests for the Open Library client. `fetch` is stubbed with responses
 * recorded from the live API (__fixtures__/open-library); live checks are
 * in open-library.integration.test.ts.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  findCandidates,
  getWork,
  getWorkDescription,
  searchBooks,
} from "./open-library";
import { UserError } from "./user-error";
import artOfFieldingExact from "./__fixtures__/open-library/search-art-of-fielding-title-suggest.json";
import artOfFieldingQ from "./__fixtures__/open-library/search-art-of-fielding-q.json";
import brilliantFriendExact from "./__fixtures__/open-library/search-my-brilliant-friend-title-suggest.json";
import brilliantFriendQ from "./__fixtures__/open-library/search-my-brilliant-friend-q.json";
import disappearersExact from "./__fixtures__/open-library/search-disappearers-title-suggest.json";
import disappearersQ from "./__fixtures__/open-library/search-disappearers-q.json";
import disappearersAuthorExact from "./__fixtures__/open-library/search-disappearers-marlon-james-title-suggest.json";
import disappearersAuthorQ from "./__fixtures__/open-library/search-disappearers-marlon-james-q.json";
import nineteenEightyFourExact from "./__fixtures__/open-library/search-1984-title-suggest.json";
import nineteenEightyFourQ from "./__fixtures__/open-library/search-1984-q.json";
import harryPotterExact from "./__fixtures__/open-library/search-harry-potter-title-suggest.json";
import newYorkTriloTitle from "./__fixtures__/open-library/search-new-york-trilo-title-suggest.json";
import newYorkTriloQ from "./__fixtures__/open-library/search-new-york-trilo-q.json";
import harryPotterQ from "./__fixtures__/open-library/search-harry-potter-q.json";

const SEARCH_FIXTURES: Record<string, { exact: unknown; q: unknown }> = {
  "the art of fielding": { exact: artOfFieldingExact, q: artOfFieldingQ },
  "my brilliant friend": { exact: brilliantFriendExact, q: brilliantFriendQ },
  "the disappearers": { exact: disappearersExact, q: disappearersQ },
  "the disappearers marlon james": {
    exact: disappearersAuthorExact,
    q: disappearersAuthorQ,
  },
  "harry potter": { exact: harryPotterExact, q: harryPotterQ },
  "new york trilo": { exact: newYorkTriloTitle, q: newYorkTriloQ },
  "1984": { exact: nineteenEightyFourExact, q: nineteenEightyFourQ },
};

const THE_DISAPPEARERS = "OL45862992W";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface FixtureDoc {
  key: string;
  [field: string]: unknown;
}

/** Only the fields a request asks for, as Open Library answers. */
function withFields(docs: FixtureDoc[], fields: string[]) {
  return docs.map((doc) =>
    Object.fromEntries(
      Object.entries(doc).filter(([field]) => fields.includes(field))
    )
  );
}

/** The follow-up for edition titles: `(typed words) AND key:("…" OR "…")`. */
const EDITIONS_QUERY = /^\((.*)\) AND key:\((.*)\)$/;

const EXACT_QUERY = /^title_suggest:(.*)$/;

/** The words a title search is for: `("new york" trilo*)` → `new york trilo`. */
const wordsOf = (titleQuery: string) => titleQuery.replace(/["()*]/g, "");

/** Route /search.json requests to the recorded fixtures. */
function searchRouter(input: RequestInfo | URL): Response {
  const url = new URL(String(input));
  if (url.pathname !== "/search.json") {
    return jsonResponse({ error: "not found" }, 404);
  }
  const q = url.searchParams.get("q") ?? "";
  const fields = (url.searchParams.get("fields") ?? "").split(",");
  const exact = EXACT_QUERY.exec(q);
  const editions = EDITIONS_QUERY.exec(q);
  const typed = exact ? wordsOf(exact[1]) : (editions?.[1] ?? q);
  const fixture = SEARCH_FIXTURES[typed.toLowerCase()];
  if (!fixture) {
    return jsonResponse({ num_found: 0, start: 0, docs: [] });
  }
  const { docs } = (exact ? fixture.exact : fixture.q) as {
    docs: FixtureDoc[];
  };
  const wanted = editions
    ? docs.filter(({ key }) => editions[2].includes(`"${key}"`))
    : docs;
  return jsonResponse({ docs: withFields(wanted, fields) });
}

const fetchMock = vi.fn<typeof fetch>();

/** The query parameters of every request made so far. */
const requests = () =>
  fetchMock.mock.calls.map(([input]) => new URL(String(input)).searchParams);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("searchBooks", () => {
  beforeEach(() => {
    fetchMock.mockImplementation(async (input) => searchRouter(input));
  });

  it("runs an exact-title and a general search in parallel", async () => {
    await searchBooks("the art of fielding");

    const urls = fetchMock.mock.calls.map(([input]) => new URL(String(input)));
    expect(urls.map((u) => u.origin + u.pathname)).toEqual([
      "https://openlibrary.org/search.json",
      "https://openlibrary.org/search.json",
    ]);
    expect(urls.map((u) => u.searchParams.get("q"))).toEqual([
      'title_suggest:("the art of" fielding*)',
      "the art of fielding",
    ]);
  });

  it("never asks a search for editions, ISBNs or page counts, which are slow or unused", async () => {
    await searchBooks("my brilliant friend");

    const [titles, everything] = requests().map((r) => r.get("fields"));
    for (const fields of [titles, everything]) {
      expect(fields).not.toMatch(/editions|isbn|pages/);
    }
  });

  it("doesn't follow up when the first result's title is what was typed", async () => {
    // Its third result, Moneyball, isn't, which doesn't matter.
    const [first] = await searchBooks("the art of fielding");
    expect(first.title).toBe("The Art of Fielding");
    expect(requests()).toHaveLength(2);
  });

  it("doesn't follow up on a search for an author", async () => {
    const novel = { key: "/works/OL1W", title: "N", author_name: ["Ann Lee"] };
    fetchMock.mockImplementation(async () => jsonResponse({ docs: [novel] }));
    await searchBooks("ann lee");
    expect(requests()).toHaveLength(2);
  });

  it("asks for the editions of a first result that's titled otherwise", async () => {
    await searchBooks("my brilliant friend");

    const followUps = requests().slice(2);
    expect(followUps).toHaveLength(1);
    // The typed words pick the edition. The other results match already.
    expect(followUps[0].get("q")).toBe(
      '(my brilliant friend) AND key:("/works/OL16520879W")'
    );
    expect(followUps[0].get("fields")).toBe("key,editions,editions.title");
  });

  it.each([
    ["fails", () => jsonResponse({ error: "down" }, 503)],
    ["finds nothing", () => jsonResponse({ docs: [] })],
  ])("keeps the first results when the follow-up %s", async (_, answer) => {
    fetchMock.mockImplementation(async (input) => {
      const q = new URL(String(input)).searchParams.get("q") ?? "";
      return EDITIONS_QUERY.test(q) ? answer() : searchRouter(input);
    });

    const results = await searchBooks("my brilliant friend");
    expect(requests()).toHaveLength(3);
    expect(results).toHaveLength(5);
    expect(results).toContainEqual(
      expect.objectContaining({ id: "OL16520879W", title: "L'amica geniale" })
    );
  });

  it.each([
    // The last word may be unfinished.
    ["New York Trilo", '("new york" trilo*)'],
    ["dune", "(dune*)"],
    ["Sophie's cho", '("sophie\'s" cho*)'],
    ["sophie’s", "(sophie's*)"], // iPhones type curly apostrophes
    ["l'étran", "(l'étran*)"],
    ["война и мир", '("война и" мир*)'],
    ["catch-twenty", '("catch-" twenty*)'],
    // Too short to look up by its beginning.
    ["New York Tr", '"new york tr"'],
    ["it", '"it"'],
    // Not words, or scripts written without spaces.
    ["1984", '"1984"'],
    ["9780571152230", '"9780571152230"'],
    ["the 1990s", '"the 1990s"'],
    ["ノルウェイの森", '"ノルウェイの森"'],
    // Nothing the reader types is query syntax.
    ['the "art" of fielding', '("the art of" fielding*)'],
    ["war NOT", '("war" not*)'],
    ["title:(foo", '("title" foo*)'],
    ["foo*) OR key:*", '("foo or" key*)'],
    ["(dune", "(dune*)"],
    ["trilogy!", "(trilogy*)"],
  ])("looks up the title %j as %s", async (typed, expected) => {
    await searchBooks(typed);
    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.searchParams.get("q")).toBe(`title_suggest:${expected}`);
  });

  it.each([
    ["The  Overstory ", "the overstory"], // one cache entry however it's typed
    ["Trust / Hernan Diaz", "trust hernan diaz"],
    ["Trust - Hernan Diaz", "trust hernan diaz"],
    ["10:04 ben lerner", "10 04 ben lerner"],
    ["NOT a love story", "not a love story"],
    ["Where’d You Go, Bernadette?", "where'd you go, bernadette"],
    ["M*A*S*H", "mash"],
    ["Catch-22", "catch-22"],
    ["J.R.R. Tolkien", "j.r.r. tolkien"],
  ])("searches generally for %j as %j", async (typed, expected) => {
    await findCandidates(typed, "everything");
    expect(requests()[0].get("q")).toBe(expected);
  });

  it("skips the general search when it's too short for Open Library", async () => {
    await searchBooks("it");
    expect(requests().map((r) => r.get("q"))).toEqual(['title_suggest:"it"']);
  });

  it("finds a book whose title is only partly typed", async () => {
    const results = await searchBooks("New York Trilo");
    expect(results[0]).toMatchObject({
      title: "The New York Trilogy",
      author: "Paul Auster",
    });
  });

  it("leaves out what the general search finds for an unfinished word", async () => {
    // Its only result, and so its top one.
    expect(newYorkTriloQ.docs.map((d) => d.title)).toEqual([
      "Der Ritt der Walkuren",
    ]);
    const results = await searchBooks("New York Trilo");
    expect(results).toHaveLength(5);
    expect(results.map((b) => b.title)).not.toContain("Der Ritt der Walkuren");
  });

  it("keeps an author's books when a title only starts with their name", async () => {
    const novel = { key: "/works/OL1W", title: "N", author_name: ["Ann Lee"] };
    const other = { key: "/works/OL2W", title: "Leeds" };
    fetchMock.mockImplementation(async (input) => {
      const q = new URL(String(input)).searchParams.get("q") ?? "";
      return jsonResponse({ docs: [EXACT_QUERY.test(q) ? other : novel] });
    });
    const results = await searchBooks("lee");
    expect(results.map((b) => b.title)).toEqual(["N", "Leeds"]);
  });

  it("ranks the most popular exact title match first", async () => {
    const results = await searchBooks("the art of fielding");

    expect(results[0]).toMatchObject({
      id: "OL15936402W",
      author: "Chad Harbach",
      externalId: "OL15936402W",
      externalSource: "open_library",
    });
    expect(results[0].title.toLowerCase()).toBe("the art of fielding");
    expect(results[0].coverUrl).toMatch(
      /^https:\/\/covers\.openlibrary\.org\/b\/id\/\d+-M\.jpg$/
    );
  });

  it("ranks title matches above results that only share common words", async () => {
    const results = await searchBooks("the art of fielding");

    expect(
      results.every((b) => b.title.toLowerCase().includes("art of fielding"))
    ).toBe(true);
  });

  it("finds an exact title that stemming buries under near-matches", async () => {
    // The general search stems "disappearers" to "disappear" and ranks
    // popular "Disappearing…" titles first; this work isn't in its top 20.
    expect(
      disappearersQ.docs.some((d) => d.key === `/works/${THE_DISAPPEARERS}`)
    ).toBe(false);

    const results = await searchBooks("the disappearers");
    expect(results[0]).toMatchObject({
      id: THE_DISAPPEARERS,
      title: "The Disappearers",
      author: "Marlon James",
    });
  });

  it("ignores author words in the query when matching titles", async () => {
    const results = await searchBooks("the disappearers marlon james");
    expect(results[0].id).toBe(THE_DISAPPEARERS);
  });

  it("keeps the general search's top result when it matched a title we can't see", async () => {
    // No returned title of Orwell's work contains "1984", but it's Open
    // Library's top general result; exact-titled adaptations must not bury it.
    const results = await searchBooks("1984");
    expect(results[0]).toMatchObject({
      id: "OL1168083W",
      author: "George Orwell",
    });
    expect(results.slice(1).every((b) => b.title.startsWith("1984"))).toBe(
      true
    );
  });

  it("deduplicates works returned by both searches", async () => {
    const results = await searchBooks("the art of fielding");
    const ids = results.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("leaves out what only ranking needs", async () => {
    const [first] = await searchBooks("the art of fielding");
    expect(first).not.toHaveProperty("authors");
    expect(first).not.toHaveProperty("editionTitles");
    expect(first).not.toHaveProperty("editionCount");
  });

  it("returns at most 5 results", async () => {
    const results = await searchBooks("harry potter");
    expect(results).toHaveLength(5);
    expect(results.every((b) => b.title.includes("Harry Potter"))).toBe(true);
  });

  it("finds translated works by their English edition title", async () => {
    const results = await searchBooks("my brilliant friend");

    expect(results[0]).toMatchObject({
      id: "OL16520879W",
      title: "My Brilliant Friend", // work title is "L'amica geniale"
      author: "Elena Ferrante",
    });
  });

  it("returns [] without calling the API for a blank query", async () => {
    expect(await searchBooks("")).toEqual([]);
    expect(await searchBooks("   ")).toEqual([]);
    expect(await searchBooks(" ?! ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still returns results when the exact-title search fails", async () => {
    fetchMock.mockImplementation(async (input) => {
      const q = new URL(String(input)).searchParams.get("q") ?? "";
      if (EXACT_QUERY.test(q)) throw new Error("network down");
      return searchRouter(input);
    });

    const results = await searchBooks("the art of fielding");
    expect(results[0].id).toBe("OL15936402W");
  });

  it("still finds exact titles when the general search fails", async () => {
    fetchMock.mockImplementation(async (input) => {
      const q = new URL(String(input)).searchParams.get("q") ?? "";
      if (!EXACT_QUERY.test(q)) return jsonResponse({ error: "down" }, 503);
      return searchRouter(input);
    });

    const results = await searchBooks("the disappearers");
    expect(results[0].id).toBe(THE_DISAPPEARERS);
  });

  it("says so when both searches fail", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}, 503));
    await expect(searchBooks("the art of fielding")).rejects.toThrow(UserError);
  });

  it("says so when one fails and the other finds nothing", async () => {
    fetchMock.mockImplementation(async (input) => {
      const q = new URL(String(input)).searchParams.get("q") ?? "";
      return EXACT_QUERY.test(q)
        ? jsonResponse({ docs: [] })
        : jsonResponse({}, 503);
    });
    await expect(searchBooks("the art of fielding")).rejects.toThrow(UserError);
  });
});

describe("every request", () => {
  it("says who's calling, and gives up in time", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}, 503));
    await expect(searchBooks("dune")).rejects.toThrow(UserError);
    await getWork("OL1W", "Dune");
    await getWorkDescription("OL1W");

    expect(fetchMock).toHaveBeenCalledTimes(4);
    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).get("User-Agent")).toMatch(
        /^ReadersChoice \(\S+@\S+\)$/
      );
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("logs a failure, without what was searched for", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}, 429));
    await expect(findCandidates("dune", "titles")).rejects.toThrow(UserError);
    expect(vi.mocked(console.warn).mock.calls).toEqual([
      ["Open Library /search.json failed:", 429],
    ]);
  });
});

describe("getWork", () => {
  const work = {
    key: "/works/OL274505W",
    title: "Cien años de soledad",
    author_name: ["Gabriel García Márquez"],
    cover_i: 1,
    isbn: ["9780060883287"],
    number_of_pages_median: 417,
  };
  const EDITIONS = /\/works\/OL274505W\/editions\.json$/;
  function serve(editions: Response) {
    fetchMock.mockImplementation(async (input) =>
      EDITIONS.test(new URL(String(input)).pathname)
        ? editions.clone()
        : jsonResponse({
            docs: withFields(
              [work],
              (new URL(String(input)).searchParams.get("fields") ?? "").split(
                ","
              )
            ),
          })
    );
  }
  const editions = jsonResponse({
    entries: [
      { title: "[( One Hundred Years of Solitude )] Hardcover" },
      { title: "One hundred years of solitude" },
      {},
      { title: "One Hundred Years of Solitude" },
    ],
  });

  it("keeps the edition title the reader picked", async () => {
    serve(editions);
    expect(
      await getWork("OL274505W", "One Hundred Years of Solitude")
    ).toMatchObject({
      title: "One Hundred Years of Solitude",
      author: "Gabriel García Márquez",
      externalId: "OL274505W",
      // Search leaves these out, but we save them.
      isbn: "9780060883287",
      pageCount: 417,
    });
  });

  it("uses the work's own title when the given one isn't real", async () => {
    serve(editions);
    for (const title of ["Buy pills", "One Hundred", '" OR key:*', ""]) {
      expect((await getWork("OL274505W", title))?.title).toBe(work.title);
    }
  });

  it("gives up rather than guess when it can't check the title", async () => {
    serve(jsonResponse({}, 503));
    expect(await getWork("OL274505W", "One Hundred Years")).toBeNull();
    // The work's own title needs no checking.
    expect((await getWork("OL274505W", work.title))?.title).toBe(work.title);
  });

  it("returns null for an unknown work, another work, or an outage", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ docs: [] }));
    expect(await getWork("OL274505W", "T")).toBeNull();
    fetchMock.mockImplementation(async () => jsonResponse({ docs: [work] }));
    expect(await getWork("OL9W", "T")).toBeNull();
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await getWork("OL274505W", "T")).toBeNull();
  });
});

describe("getWorkDescription", () => {
  it("accepts a plain string description", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        key: "/works/OL1W",
        title: "T",
        description: "  Plain  text ",
      })
    );
    expect(await getWorkDescription("OL1W")).toBe("Plain text");
  });

  it("returns undefined when there is no description or no work", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ key: "/works/OL1W", title: "T" })
    );
    expect(await getWorkDescription("OL1W")).toBeUndefined();

    fetchMock.mockResolvedValueOnce(jsonResponse({}, 404));
    expect(await getWorkDescription("OL1W")).toBeUndefined();
  });
});
