import { describe, expect, it } from "vitest";
import { clubTone } from "./club-tone";

describe("clubTone", () => {
  it("never changes a club's colour", () => {
    // Members know their club by it, and both apps must agree.
    expect(clubTone("22222222-0000-4000-8000-000000000001")).toBe("rust");
  });
});
