import { describe, expect, it, vi } from "vitest";
import {
  isObjectionable,
  presentableName,
  refuseObjectionable,
  refuseObjectionableEdit,
} from "./content-filter";

describe("isObjectionable", () => {
  it("allows people's names", () => {
    for (const name of [
      "Kevin Fu",
      "Tu Fu",
      "Francis Fukuyama",
      "Emil Fackenheim",
      "Ralf Fücks",
      "Klaus Fuchs",
      "Bich Nguyen",
      "Eve Babitz",
      "Harshit Sharma",
      "Sheila Dikshit",
      "Shital Shah",
      "Slutsky",
      "Fagan",
      "Fagin",
      "Robert Fagles",
      "Lygia Fagundes Telles",
      "Kike Hernández",
      "Apichatporn",
      "Pornchai",
      "Cuntz",
      "Tranyshyn",
      "Philip K. Dick",
      "Warren Gook",
      "J. R. R. Tolkien",
      "George R. R. Martin",
    ]) {
      expect(isObjectionable(name, "public"), name).toBe(false);
    }
  });

  it("allows what book clubs write about", () => {
    for (const text of [
      "Moby Dick",
      "The Rape of Lucrece",
      "The Negro Speaks of Rivers",
      "Dykes to Watch Out For",
      "Vagina: A New Biography",
      "Scunthorpe Readers",
      "On Bullshit",
      "The Ethical Slut",
      "Stitch 'n Bitch",
      "Bitch Planet",
      "a chink in the armor",
      "fire retardant",
      "anti-pornography activist Andrea Dworkin",
      "a trip to Niger and Nigeria",
      "1984, 2001 and Catch-22!",
      "Bring $5 @ 7pm!!",
      "Bring 5pics",
      "Je suis en retard",
    ]) {
      expect(isObjectionable(text, "public"), text).toBe(false);
    }
  });

  it("refuses slurs everywhere, however they're spelled", () => {
    for (const text of [
      "you retard",
      "f4ggot",
      "F@GGOTS!",
      "CUNT",
      "c.u.n.t",
      "you c u n t",
      "you are a c.u.n.t",
      "cuuunt",
      "niggger",
      "cu\u200Bnt",
    ]) {
      expect(isObjectionable(text, "club"), text).toBe(true);
    }
  });

  it("only minds swearing where strangers read it", () => {
    const title = "The Subtle Art of Not Giving a Fuck";
    expect(isObjectionable(title, "club")).toBe(false);
    expect(isObjectionable(title, "public")).toBe(true);
    expect(isObjectionable("sh1t club", "public")).toBe(true);
    expect(isObjectionable("Oh shit!", "public")).toBe(true);
    expect(isObjectionable("f.u.c.k u", "public")).toBe(true);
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

describe("refuseObjectionableEdit", () => {
  it("lets text through if it was already there", async () => {
    const current = async () => "a retard";
    await refuseObjectionableEdit("club", "a retard", current);
    await expect(
      refuseObjectionableEdit("club", "two retards", current)
    ).rejects.toThrow("language we don't allow");
  });

  it("doesn't look up what was there for ordinary text", async () => {
    const current = vi.fn();
    await refuseObjectionableEdit("club", "Bring snacks", current);
    expect(current).not.toHaveBeenCalled();
  });
});

it("gives a provider's name only if we can show it", () => {
  expect(presentableName(" Bob Lee ")).toBe("Bob Lee");
  expect(presentableName("Fuck You")).toBeNull();
  expect(presentableName(null)).toBeNull();
});
