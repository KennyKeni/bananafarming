import { expect, test } from "vitest";
import { PERKS, pickPerk, type PerkKey } from "./config";
import { UPGRADES } from "../upgrades/config";

test("PERKS has unique keys", () => {
  const keys = PERKS.map((p) => p.key);
  expect(new Set(keys).size).toBe(keys.length);
});

test("every perk target is a valid UpgradeKey or 'click'", () => {
  const valid = new Set<string>(UPGRADES.map((u) => u.key));
  valid.add("click");
  for (const p of PERKS) {
    expect(valid.has(p.target)).toBe(true);
  }
});

test("every perk has positive weight", () => {
  for (const p of PERKS) {
    expect(p.weight).toBeGreaterThan(0);
  }
});

test("pickPerk is deterministic for the same random input", () => {
  const a = pickPerk(0.37);
  const b = pickPerk(0.37);
  expect(a.key).toBe(b.key);
});

test("pickPerk returns the first perk when random is 0", () => {
  const picked = pickPerk(0);
  expect(picked.key).toBe(PERKS[0].key);
});

test("pickPerk returns the last perk when random is just under 1", () => {
  const picked = pickPerk(0.9999999);
  expect(picked.key).toBe(PERKS[PERKS.length - 1].key);
});

test("pickPerk covers every perk across evenly-spaced samples", () => {
  const seen = new Set<PerkKey>();
  for (let i = 0; i < 1000; i++) {
    seen.add(pickPerk(i / 1000).key);
  }
  for (const p of PERKS) {
    expect(seen.has(p.key)).toBe(true);
  }
});

test("pickPerk common perks are more frequent than rare ones", () => {
  const counts: Record<string, number> = {};
  for (let i = 0; i < 10000; i++) {
    const p = pickPerk(i / 10000);
    counts[p.key] = (counts[p.key] ?? 0) + 1;
  }
  // cursor-2x is weight 1, cursor-5x is weight 0.1; expect ~10× difference
  expect(counts["cursor-2x"]).toBeGreaterThan(counts["cursor-5x"] * 5);
});

test("unlucky perk exists with multiplier 0.5 and targets click", () => {
  const unlucky = PERKS.find((p) => p.key === "unlucky");
  expect(unlucky).toBeDefined();
  expect(unlucky!.multiplier).toBe(0.5);
  expect(unlucky!.target).toBe("click");
});
