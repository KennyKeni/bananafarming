import type { UpgradeKey } from "../upgrades/config";

export type PerkTarget = UpgradeKey | "click";

export const LOOTBOX_COST = 500;

export const TARGETS: readonly PerkTarget[] = [
  "cursor",
  "grandma",
  "farm",
  "mine",
  "click",
];

export const TARGET_EMOJIS: Record<PerkTarget, string> = {
  cursor: "👆",
  grandma: "👵",
  farm: "🌾",
  mine: "⛏️",
  click: "💪",
  gstack: "🧠",
};

// Reciprocal-paired around 1.0: geometric mean = 1.
// Rolling uniformly from this list gives neutral expected-log outcome.
export const MULTIPLIERS: readonly number[] = [
  0.1, 0.2, 0.25, 0.33, 0.5, 1.0, 2.0, 3.0, 4.0, 5.0, 10.0,
];

export type LootboxRoll = {
  target: PerkTarget;
  multiplier: number;
};

export function pickLootboxRoll(
  rngTarget: number,
  rngMul: number,
): LootboxRoll {
  const tIdx = Math.min(
    TARGETS.length - 1,
    Math.floor(rngTarget * TARGETS.length),
  );
  const mIdx = Math.min(
    MULTIPLIERS.length - 1,
    Math.floor(rngMul * MULTIPLIERS.length),
  );
  return {
    target: TARGETS[tIdx],
    multiplier: MULTIPLIERS[mIdx],
  };
}

export function effectiveMultipliers(
  rolls: ReadonlyArray<{ target: string; multiplier: number }>,
): Record<PerkTarget, number> {
  const result = {} as Record<PerkTarget, number>;
  for (const t of TARGETS) result[t] = 1;
  for (const r of rolls) {
    if (r.target in result) {
      result[r.target as PerkTarget] *= r.multiplier;
    }
  }
  return result;
}
