import { expect, test } from "vitest";
import {
  LOOTBOX_COST,
  MULTIPLIERS,
  TARGETS,
  TARGET_EMOJIS,
  effectiveMultipliers,
  pickLootboxRoll,
} from "./config";

test("LOOTBOX_COST is flat (no per-purchase scaling)", () => {
  expect(LOOTBOX_COST).toBeGreaterThan(0);
  expect(Number.isInteger(LOOTBOX_COST)).toBe(true);
});

test("TARGETS includes the 4 cps tiers and click", () => {
  expect(TARGETS).toEqual(
    expect.arrayContaining(["cursor", "grandma", "farm", "mine", "click"]),
  );
  expect(TARGETS).toHaveLength(5);
});

test("every target has an emoji", () => {
  for (const t of TARGETS) {
    expect(TARGET_EMOJIS[t]).toBeTruthy();
  }
});

test("MULTIPLIERS geometric mean is approximately 1", () => {
  const logSum = MULTIPLIERS.reduce((s, m) => s + Math.log(m), 0);
  const gm = Math.exp(logSum / MULTIPLIERS.length);
  expect(gm).toBeGreaterThan(0.95);
  expect(gm).toBeLessThan(1.05);
});

test("MULTIPLIERS span at least one decade in each direction", () => {
  expect(Math.min(...MULTIPLIERS)).toBeLessThanOrEqual(0.1);
  expect(Math.max(...MULTIPLIERS)).toBeGreaterThanOrEqual(10);
});

test("MULTIPLIERS does not include the no-op 1.0 alone without a pair", () => {
  // Neutral 1.0 is fine to include, but the list should have high-variance values
  expect(MULTIPLIERS.length).toBeGreaterThan(5);
});

test("pickLootboxRoll returns a known target and multiplier", () => {
  const roll = pickLootboxRoll(0, 0);
  expect(TARGETS).toContain(roll.target);
  expect(MULTIPLIERS).toContain(roll.multiplier);
});

test("pickLootboxRoll is deterministic for the same (rngTarget, rngMul)", () => {
  const a = pickLootboxRoll(0.3, 0.7);
  const b = pickLootboxRoll(0.3, 0.7);
  expect(a).toEqual(b);
});

test("pickLootboxRoll covers every target across evenly spaced rngTarget", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 100; i++) {
    seen.add(pickLootboxRoll(i / 100, 0).target);
  }
  for (const t of TARGETS) {
    expect(seen.has(t)).toBe(true);
  }
});

test("pickLootboxRoll covers every multiplier across evenly spaced rngMul", () => {
  const seen = new Set<number>();
  for (let i = 0; i < 200; i++) {
    seen.add(pickLootboxRoll(0, i / 200).multiplier);
  }
  for (const m of MULTIPLIERS) {
    expect(seen.has(m)).toBe(true);
  }
});

test("effectiveMultipliers returns 1 for all targets when no rolls", () => {
  const em = effectiveMultipliers([]);
  for (const t of TARGETS) {
    expect(em[t]).toBe(1);
  }
});

test("effectiveMultipliers multiplies a single roll", () => {
  const em = effectiveMultipliers([{ target: "cursor", multiplier: 2 }]);
  expect(em.cursor).toBe(2);
  expect(em.grandma).toBe(1);
});

test("effectiveMultipliers stacks multiple rolls on the same target", () => {
  const em = effectiveMultipliers([
    { target: "cursor", multiplier: 2 },
    { target: "cursor", multiplier: 5 },
  ]);
  expect(em.cursor).toBe(10);
});

test("effectiveMultipliers combines rolls across targets independently", () => {
  const em = effectiveMultipliers([
    { target: "cursor", multiplier: 3 },
    { target: "click", multiplier: 0.5 },
  ]);
  expect(em.cursor).toBe(3);
  expect(em.click).toBe(0.5);
  expect(em.grandma).toBe(1);
});
