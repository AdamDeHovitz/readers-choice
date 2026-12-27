import { expect, it } from "vitest";
import { isTimeZone } from "./notifications";

it.each([
  ["America/New_York", true],
  ["UTC", true],
  ["Mars/Olympus_Mons", false],
  ["", false],
])("isTimeZone(%j) is %s", (name, valid) => {
  expect(isTimeZone(name)).toBe(valid);
});
