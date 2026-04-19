import { expect, test } from "vitest";
import {
  CRITBOX_COST,
  CRITBOX_COST_MULTIPLIER,
  CRIT_CHANCE_BASE,
  CRIT_CHANCE_DELTA,
  CRIT_MULT_BASE,
  CRIT_MULT_DELTA,
  LOOTBOX_COST,
  MULTIPLIERS,
  TARGETS,
  TARGET_EMOJIS,
  critboxCostAt,
  effectiveCritChance,
  effectiveCritMultiplier,
  effectiveMultipliers,
  lootboxCostAt,
  pickCritboxRoll,
  pickLootboxRoll,
} from "./config";

test("LOOTBOX_COST is the base cost before any doubling", () => {
  expect(LOOTBOX_COST).toBeGreaterThan(0);
  expect(Number.isInteger(LOOTBOX_COST)).toBe(true);
});

test("lootboxCostAt doubles with each open", () => {
  expect(lootboxCostAt(0)).toBe(LOOTBOX_COST);
  expect(lootboxCostAt(1)).toBe(LOOTBOX_COST * 2);
  expect(lootboxCostAt(2)).toBe(LOOTBOX_COST * 4);
  expect(lootboxCostAt(3)).toBe(LOOTBOX_COST * 8);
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

test("MULTIPLIERS geometric mean is approximately 1 (unbiased)", () => {
  const logSum = MULTIPLIERS.reduce((s, m) => s + Math.log(m), 0);
  const gm = Math.exp(logSum / MULTIPLIERS.length);
  expect(gm).toBeGreaterThan(0.95);
  expect(gm).toBeLessThan(1.05);
});

test("MULTIPLIERS is reciprocal-symmetric around 1", () => {
  for (const m of MULTIPLIERS) {
    const reciprocal = 1 / m;
    const hasPair = MULTIPLIERS.some((x) => Math.abs(x - reciprocal) < 1e-9);
    expect(hasPair).toBe(true);
  }
});

test("MULTIPLIERS excludes the neutral 1.0 (every roll must change something)", () => {
  expect(MULTIPLIERS).not.toContain(1);
});

test("MULTIPLIERS are all clean decimals (no 0.33-style rounding)", () => {
  for (const m of MULTIPLIERS) {
    const rounded = Math.round(m * 100) / 100;
    expect(rounded).toBe(m);
  }
});

test("MULTIPLIERS covers both sides of 1", () => {
  expect(MULTIPLIERS.some((m) => m < 1)).toBe(true);
  expect(MULTIPLIERS.some((m) => m > 1)).toBe(true);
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

test("effectiveMultipliers clamps compounded value at 0.1x minimum", () => {
  const em = effectiveMultipliers([
    { target: "cursor", multiplier: 0.25 },
    { target: "cursor", multiplier: 0.25 },
    { target: "cursor", multiplier: 0.25 },
  ]);
  expect(em.cursor).toBe(0.1);
});

test("effectiveMultipliers clamps compounded value at 10x maximum", () => {
  const em = effectiveMultipliers([
    { target: "farm", multiplier: 4 },
    { target: "farm", multiplier: 4 },
  ]);
  expect(em.farm).toBe(10);
});

test("effectiveMultipliers leaves in-range compounded values unclamped", () => {
  const em = effectiveMultipliers([
    { target: "mine", multiplier: 2 },
    { target: "mine", multiplier: 2 },
  ]);
  expect(em.mine).toBe(4);
});

test("effectiveMultipliers ignores crit and critmult rolls", () => {
  const em = effectiveMultipliers([
    { target: "crit", multiplier: 0.01 },
    { target: "critmult", multiplier: 1 },
    { target: "cursor", multiplier: 2 },
  ]);
  expect(em.cursor).toBe(2);
  for (const t of TARGETS) {
    if (t !== "cursor") expect(em[t]).toBe(1);
  }
});

test("CRITBOX_COST is a positive integer base", () => {
  expect(CRITBOX_COST).toBeGreaterThan(0);
  expect(Number.isInteger(CRITBOX_COST)).toBe(true);
});

test("CRITBOX_COST_MULTIPLIER is 1.1", () => {
  expect(CRITBOX_COST_MULTIPLIER).toBe(1.1);
});

test("CRIT_CHANCE_DELTA is 0.01 and CRIT_MULT_DELTA is 1", () => {
  expect(CRIT_CHANCE_DELTA).toBe(0.01);
  expect(CRIT_MULT_DELTA).toBe(1);
});

test("critboxCostAt scales by 1.1^n from base and rounds to integer", () => {
  expect(critboxCostAt(0)).toBe(CRITBOX_COST);
  expect(critboxCostAt(1)).toBe(Math.round(CRITBOX_COST * 1.1));
  expect(critboxCostAt(3)).toBe(Math.round(CRITBOX_COST * 1.1 ** 3));
  expect(Number.isInteger(critboxCostAt(5))).toBe(true);
  expect(Number.isInteger(critboxCostAt(10))).toBe(true);
});

test("pickCritboxRoll returns ±CRIT_CHANCE_DELTA chance and ±CRIT_MULT_DELTA mult", () => {
  const neg = pickCritboxRoll(0, 0);
  expect(neg.chance).toBe(-CRIT_CHANCE_DELTA);
  expect(neg.mult).toBe(-CRIT_MULT_DELTA);
  const pos = pickCritboxRoll(0.99, 0.99);
  expect(pos.chance).toBe(CRIT_CHANCE_DELTA);
  expect(pos.mult).toBe(CRIT_MULT_DELTA);
});

test("pickCritboxRoll is deterministic for the same rng inputs", () => {
  expect(pickCritboxRoll(0.3, 0.7)).toEqual(pickCritboxRoll(0.3, 0.7));
});

test("pickCritboxRoll splits chance at 0.5 boundary", () => {
  expect(pickCritboxRoll(0.49, 0).chance).toBe(-CRIT_CHANCE_DELTA);
  expect(pickCritboxRoll(0.5, 0).chance).toBe(CRIT_CHANCE_DELTA);
});

test("CRIT_CHANCE_BASE is 0.10 (10%) and CRIT_MULT_BASE is 10", () => {
  expect(CRIT_CHANCE_BASE).toBe(0.1);
  expect(CRIT_MULT_BASE).toBe(10);
});

test("effectiveCritChance returns the base chance when no rolls", () => {
  expect(effectiveCritChance([])).toBe(CRIT_CHANCE_BASE);
});

test("effectiveCritChance sums rolls onto the base, ignoring non-crit targets", () => {
  const v = effectiveCritChance([
    { target: "crit", multiplier: 0.01 },
    { target: "crit", multiplier: 0.01 },
    { target: "critmult", multiplier: 5 },
    { target: "cursor", multiplier: 10 },
  ]);
  expect(v).toBeCloseTo(CRIT_CHANCE_BASE + 0.02, 10);
});

test("effectiveCritChance clamps at 0 when negative rolls drop below base", () => {
  const rolls = Array.from({ length: 20 }, () => ({
    target: "crit",
    multiplier: -0.01,
  }));
  expect(effectiveCritChance(rolls)).toBe(0);
});

test("effectiveCritChance clamps at 1 (no over 100%)", () => {
  const rolls = Array.from({ length: 200 }, () => ({
    target: "crit",
    multiplier: 0.01,
  }));
  expect(effectiveCritChance(rolls)).toBe(1);
});

test("effectiveCritMultiplier returns the base when no rolls", () => {
  expect(effectiveCritMultiplier([])).toBe(CRIT_MULT_BASE);
});

test("effectiveCritMultiplier sums rolls onto the base, ignoring non-critmult", () => {
  const v = effectiveCritMultiplier([
    { target: "critmult", multiplier: 1 },
    { target: "critmult", multiplier: 1 },
    { target: "critmult", multiplier: -1 },
    { target: "crit", multiplier: 0.01 },
    { target: "farm", multiplier: 4 },
  ]);
  expect(v).toBe(CRIT_MULT_BASE + 1);
});

test("effectiveCritMultiplier floors at 0 when negatives overwhelm the base", () => {
  const rolls = Array.from({ length: 20 }, () => ({
    target: "critmult",
    multiplier: -1,
  }));
  expect(effectiveCritMultiplier(rolls)).toBe(0);
});

test("effectiveCritMultiplier has no upper clamp", () => {
  const rolls = Array.from({ length: 25 }, () => ({
    target: "critmult",
    multiplier: 1,
  }));
  expect(effectiveCritMultiplier(rolls)).toBe(CRIT_MULT_BASE + 25);
});

test("pityFactor is 0 at opens=0, rises logarithmically, and caps", async () => {
  const { PITY_CAP, pityFactor } = await import("./config");
  expect(pityFactor(0)).toBe(0);
  expect(pityFactor(1)).toBeGreaterThan(0);
  expect(pityFactor(5)).toBeGreaterThan(pityFactor(1));
  expect(pityFactor(10)).toBeGreaterThan(pityFactor(5));
  expect(pityFactor(10_000)).toBe(PITY_CAP);
  // monotonic non-decreasing
  for (let n = 0; n < 50; n++) {
    expect(pityFactor(n + 1)).toBeGreaterThanOrEqual(pityFactor(n));
  }
});

test("pityFactor plateaus — growth flattens out fast after the cap", async () => {
  const { PITY_CAP, pityFactor } = await import("./config");
  expect(pityFactor(100)).toBe(PITY_CAP);
  expect(pityFactor(1000)).toBe(PITY_CAP);
});

test("pickLootboxRoll with pity=0 behaves identically to the no-pity call", () => {
  const a = pickLootboxRoll(0.3, 0.2);
  const b = pickLootboxRoll(0.3, 0.2, 0, 0);
  expect(a).toEqual(b);
});

test("pickLootboxRoll with pity hitting forces a positive multiplier (>1)", () => {
  // rngPity < pity → pity fires
  const r = pickLootboxRoll(0.3, 0, 0, 0.9);
  expect(r.multiplier).toBeGreaterThan(1);
});

test("pickLootboxRoll with pity missing falls back to the full multiplier table", () => {
  // rngPity >= pity → no pity, low rngMul picks smallest multiplier (0.25)
  const r = pickLootboxRoll(0.3, 0, 0.99, 0.1);
  expect(r.multiplier).toBe(MULTIPLIERS[0]);
});

test("pickLootboxRoll pity picks evenly from the positive multipliers when fired", () => {
  const seen = new Set<number>();
  for (let i = 0; i < 50; i++) {
    seen.add(pickLootboxRoll(0.3, i / 50, 0, 1).multiplier);
  }
  const positives = MULTIPLIERS.filter((m) => m > 1);
  for (const m of positives) {
    expect(seen.has(m)).toBe(true);
  }
  for (const m of seen) {
    expect(m).toBeGreaterThan(1);
  }
});

test("pickCritboxRoll with pity=0 behaves identically to the no-pity call", () => {
  const a = pickCritboxRoll(0.3, 0.2);
  const b = pickCritboxRoll(0.3, 0.2, 0, 0);
  expect(a).toEqual(b);
});

test("pickCritboxRoll with pity hitting forces both chance and mult positive", () => {
  const r = pickCritboxRoll(0, 0, 0, 1);
  expect(r.chance).toBe(CRIT_CHANCE_DELTA);
  expect(r.mult).toBe(CRIT_MULT_DELTA);
});

test("pickCritboxRoll with pity missing uses normal random 50/50 split", () => {
  const neg = pickCritboxRoll(0, 0, 0.99, 0.1);
  expect(neg.chance).toBe(-CRIT_CHANCE_DELTA);
  expect(neg.mult).toBe(-CRIT_MULT_DELTA);
});
