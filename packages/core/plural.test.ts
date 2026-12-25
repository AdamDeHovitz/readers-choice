import { describe, expect, it } from "vitest";
import { count, plural } from "./plural";

describe("plural", () => {
  it("uses the singular only for exactly one", () => {
    expect(plural(0, "book")).toBe("books");
    expect(plural(1, "book")).toBe("book");
    expect(plural(2, "book")).toBe("books");
  });

  it("takes an irregular plural", () => {
    expect(plural(1, "person", "people")).toBe("person");
    expect(plural(3, "person", "people")).toBe("people");
  });
});

describe("count", () => {
  it("puts the number first, with thousands separators", () => {
    expect(count(1, "vote")).toBe("1 vote");
    expect(count(1204, "page")).toBe("1,204 pages");
  });
});
