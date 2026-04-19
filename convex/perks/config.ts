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

export const PITY_K = 0.15;
export const PITY_CAP = 0.4;

export function pityFactor(opens: number): number {
  if (opens <= 0) return 0;
  return Math.min(PITY_CAP, PITY_K * Math.log(1 + opens));
}

const POSITIVE_MULTIPLIERS: readonly number[] = MULTIPLIERS.filter(
  (m) => m > 1,
);

export function pickLootboxRoll(
  rngTarget: number,
  rngMul: number,
  rngPity: number = 1,
  pity: number = 0,
): LootboxRoll {
  const tIdx = Math.min(
    TARGETS.length - 1,
    Math.floor(rngTarget * TARGETS.length),
  );
  const pool = rngPity < pity ? POSITIVE_MULTIPLIERS : MULTIPLIERS;
  const mIdx = Math.min(pool.length - 1, Math.floor(rngMul * pool.length));
  return {
    target: TARGETS[tIdx],
    multiplier: pool[mIdx],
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

export const CRITBOX_COST = 200;
export const CRITBOX_COST_MULTIPLIER = 1.1;
export const CRIT_CHANCE_DELTA = 0.01;
export const CRIT_MULT_DELTA = 1;
export const CRIT_CHANCE_BASE = 0.1;
export const CRIT_MULT_BASE = 10;

export const CRIT_TARGET = "crit";
export const CRITMULT_TARGET = "critmult";

export function critboxCostAt(openedCount: number): number {
  return Math.round(CRITBOX_COST * CRITBOX_COST_MULTIPLIER ** openedCount);
}

export type CritboxRoll = {
  chance: number;
  mult: number;
};

export function pickCritboxRoll(
  rngChance: number,
  rngMult: number,
  rngPity: number = 1,
  pity: number = 0,
): CritboxRoll {
  const forcePositive = rngPity < pity;
  return {
    chance:
      forcePositive || rngChance >= 0.5 ? CRIT_CHANCE_DELTA : -CRIT_CHANCE_DELTA,
    mult: forcePositive || rngMult >= 0.5 ? CRIT_MULT_DELTA : -CRIT_MULT_DELTA,
  };
}

export function effectiveCritChance(
  rolls: ReadonlyArray<{ target: string; multiplier: number }>,
): number {
  let sum = CRIT_CHANCE_BASE;
  for (const r of rolls) {
    if (r.target === CRIT_TARGET) sum += r.multiplier;
  }
  return Math.min(1, Math.max(0, sum));
}

export function effectiveCritMultiplier(
  rolls: ReadonlyArray<{ target: string; multiplier: number }>,
): number {
  let sum = CRIT_MULT_BASE;
  for (const r of rolls) {
    if (r.target === CRITMULT_TARGET) sum += r.multiplier;
  }
  return Math.max(0, sum);
}
