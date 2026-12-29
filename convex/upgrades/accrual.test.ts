import { expect, test } from "vitest";
import { TICK_MS, countAt, settle } from "./accrual";

const T0 = 1_000_000;

test("countAt adds cps once per completed tick", () => {
  const counter = { count: 100, tickedAt: T0 };
  expect(countAt(counter, 14, T0)).toBe(100);
  expect(countAt(counter, 14, T0 + TICK_MS - 1)).toBe(100);
  expect(countAt(counter, 14, T0 + TICK_MS)).toBe(114);
  expect(countAt(counter, 14, T0 + 3 * TICK_MS)).toBe(142);
});

test("countAt never goes backwards when the clock is behind", () => {
  expect(countAt({ count: 100, tickedAt: T0 }, 14, T0 - 10_000)).toBe(100);
});

test("a counter without tickedAt earns nothing until it is settled", () => {
  expect(countAt({ count: 100 }, 14, T0)).toBe(100);
  expect(settle({ count: 100 }, 14, T0)).toEqual({ count: 100, tickedAt: T0 });
});

test("settle carries the partial tick so frequent writes lose no income", () => {
  let counter = { count: 0, tickedAt: T0 };
  for (let ms = 300; ms <= 30_000; ms += 300) {
    counter = settle(counter, 5, T0 + ms);
  }
  expect(counter).toEqual({ count: 75, tickedAt: T0 + 30_000 });
});
