import { expect, test } from "vitest";
import { buildStrip, REEL_LENGTH } from "./slotUtils";

test("buildStrip returns an array of REEL_LENGTH", () => {
  const strip = buildStrip(["a", "b", "c"], "b");
  expect(strip).toHaveLength(REEL_LENGTH);
});

test("buildStrip places the final item at the end", () => {
  const strip = buildStrip(["x", "y", "z"], "z");
  expect(strip[strip.length - 1]).toBe("z");
});

test("buildStrip works on number pools", () => {
  const strip = buildStrip([1, 2, 3, 4, 5], 3);
  expect(strip[strip.length - 1]).toBe(3);
  expect(strip).toHaveLength(REEL_LENGTH);
});

test("buildStrip only contains items from the pool", () => {
  const pool = ["a", "b", "c"];
  const strip = buildStrip(pool, "a");
  for (const item of strip) {
    expect(pool).toContain(item);
  }
});
