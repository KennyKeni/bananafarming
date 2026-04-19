import type { UpgradeKey } from "../upgrades/config";

export type PerkTarget = UpgradeKey | "click";

export const LOOTBOX_COST = 500;

export const LOOTBOX_COST_MULTIPLIER = 2;

export function lootboxCostAt(openedCount: number): number {
  return LOOTBOX_COST * LOOTBOX_COST_MULTIPLIER ** openedCount;
}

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

// Reciprocal-paired around 1.0: geometric mean = 1, symmetric in log-space.
// Clean decimal values only so the reel never shows ugly rounding like 0.33×.
// 1× is excluded so every lootbox roll changes something.
export const MULTIPLIERS: readonly number[] = [0.25, 0.5, 2, 4];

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

export const EFFECTIVE_MIN = 0.1;
export const EFFECTIVE_MAX = 10;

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
  for (const t of TARGETS) {
    result[t] = Math.min(EFFECTIVE_MAX, Math.max(EFFECTIVE_MIN, result[t]));
  }
  return result;
}
