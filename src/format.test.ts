import { expect, test } from "vitest";
import { formatNumber } from "./format";

test("small integers render as-is", () => {
  expect(formatNumber(0)).toBe("0");
  expect(formatNumber(7)).toBe("7");
  expect(formatNumber(123)).toBe("123");
  expect(formatNumber(999)).toBe("999");
});

test("thousands use grouping separators up to 999,999", () => {
  expect(formatNumber(1_000)).toBe("1,000");
  expect(formatNumber(12_345)).toBe("12,345");
  expect(formatNumber(999_999)).toBe("999,999");
});

test("millions collapse to M with up to two decimals", () => {
  expect(formatNumber(1_000_000)).toBe("1.00M");
  expect(formatNumber(1_234_567)).toBe("1.23M");
  expect(formatNumber(12_345_678)).toBe("12.3M");
  expect(formatNumber(123_456_789)).toBe("123M");
});

test("billions collapse to B", () => {
  expect(formatNumber(1_000_000_000)).toBe("1.00B");
  expect(formatNumber(9_876_543_210)).toBe("9.88B");
});

test("trillions collapse to T", () => {
  expect(formatNumber(1_000_000_000_000)).toBe("1.00T");
});

test("very large numbers fall back to scientific notation", () => {
  const s = formatNumber(1e18);
  expect(s).toMatch(/e\+?\d+/i);
});

test("negative numbers are preserved", () => {
  expect(formatNumber(-5)).toBe("-5");
  expect(formatNumber(-1_500_000)).toBe("-1.50M");
});

test("non-integer small numbers keep two decimals", () => {
  expect(formatNumber(0.5)).toBe("0.5");
  expect(formatNumber(2.5)).toBe("2.5");
});
