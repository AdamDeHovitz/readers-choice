import { describe, expect, it } from "vitest";
import {
  isObjectionable,
  presentableName,
  refuseObjectionable,
} from "./content-filter";

describe("isObjectionable", () => {
  it("allows what book clubs write about", () => {
    for (const text of [
      "Moby Dick",
      "Philip K. Dick",
      "The Rape of Lucrece",
      "The Negro Speaks of Rivers",
      "Dykes to Watch Out For",
      "Sex, Lies and Videotape",
      "Vagina: A New Biography",
      "Scunthorpe Readers",
      "Assassins, cocktails and classics",
      "Queer lit",
      "Dickens in Essex",
      "Bastard Out of Carolina",
    ]) {
      expect(isObjectionable(text, "public"), text).toBe(false);
    }
  });

  it("refuses slurs everywhere, however they're spelled", () => {
    for (const text of ["you retard", "f4ggot", "CUNT", "retaaard"]) {
      expect(isObjectionable(text, "club"), text).toBe(true);
    }
  });

  it("only minds swearing where strangers read it", () => {
    const title = "The Subtle Art of Not Giving a Fuck";
    expect(isObjectionable(title, "club")).toBe(false);
    expect(isObjectionable(title, "public")).toBe(true);
    expect(isObjectionable("sh1t club", "public")).toBe(true);
  });
});

it("refuses if any of the texts is objectionable, and skips empty ones", () => {
  expect(() =>
    refuseObjectionable("club", null, undefined, "Fine")
  ).not.toThrow();
  expect(() => refuseObjectionable("club", "Fine", "retard")).toThrow(
    "language we don't allow"
  );
});

it("replaces a provider's name only when it must", () => {
  expect(presentableName(" Bob Lee ")).toBe("Bob Lee");
  expect(presentableName("Fuck You")).toBe("Reader");
  expect(presentableName(null)).toBe("Reader");
});
