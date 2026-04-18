import type { UpgradeKey } from "../upgrades/config";

export type PerkTarget = UpgradeKey | "click";

export const PERKS = [
  // common (weight 1)
  { key: "cursor-2x", name: "Cursor Boost", emoji: "👆", target: "cursor", multiplier: 2, weight: 1 },
  { key: "grandma-2x", name: "Grandma Boost", emoji: "👵", target: "grandma", multiplier: 2, weight: 1 },
  { key: "farm-2x", name: "Farm Boost", emoji: "🌾", target: "farm", multiplier: 2, weight: 1 },
  { key: "mine-2x", name: "Mine Boost", emoji: "⛏️", target: "mine", multiplier: 2, weight: 1 },
  { key: "click-2x", name: "Click Boost", emoji: "💪", target: "click", multiplier: 2, weight: 1 },
  // rare (weight 0.1)
  { key: "cursor-5x", name: "Cursor Mega", emoji: "✨👆", target: "cursor", multiplier: 5, weight: 0.1 },
  { key: "grandma-5x", name: "Grandma Mega", emoji: "✨👵", target: "grandma", multiplier: 5, weight: 0.1 },
  { key: "farm-5x", name: "Farm Mega", emoji: "✨🌾", target: "farm", multiplier: 5, weight: 0.1 },
  { key: "mine-5x", name: "Mine Mega", emoji: "✨⛏️", target: "mine", multiplier: 5, weight: 0.1 },
  { key: "click-5x", name: "Click Mega", emoji: "✨💪", target: "click", multiplier: 5, weight: 0.1 },
  // unlucky (weight 0.1): 0.5× click power, stacks multiplicatively
  { key: "unlucky", name: "Butterfingers", emoji: "🤡", target: "click", multiplier: 0.5, weight: 0.1 },
] as const satisfies ReadonlyArray<{
  key: string;
  name: string;
  emoji: string;
  target: PerkTarget;
  multiplier: number;
  weight: number;
}>;

export type PerkKey = (typeof PERKS)[number]["key"];
export type PerkConfig = (typeof PERKS)[number];

export const PERK_KEYS: readonly PerkKey[] = PERKS.map((p) => p.key);

export function getPerk(key: string): PerkConfig | undefined {
  return PERKS.find((p) => p.key === key);
}

export function pickPerk(random: number): PerkConfig {
  const totalWeight = PERKS.reduce((sum, p) => sum + p.weight, 0);
  const scaled = random * totalWeight;
  let running = 0;
  for (const p of PERKS) {
    running += p.weight;
    if (scaled < running) return p;
  }
  return PERKS[PERKS.length - 1];
}

export function perkMultiplier(
  targetKey: PerkTarget,
  perksOwnedByKey: Partial<Record<PerkKey, number>>,
): number {
  let result = 1;
  for (const p of PERKS) {
    if (p.target !== targetKey) continue;
    const owned = perksOwnedByKey[p.key] ?? 0;
    if (owned > 0) result *= p.multiplier ** owned;
  }
  return result;
}
