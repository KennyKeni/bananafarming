import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { totalClickPower, totalCps, type UpgradeKey } from "./upgrades/config";
import {
  CRIT_CHANCE_BASE,
  CRIT_MULT_BASE,
  effectiveCritChance,
  effectiveCritMultiplier,
  effectiveMultipliers,
} from "./perks/config";

export type CounterCacheValues = {
  cachedClickPower: number;
  cachedCps: number;
  cachedCritChance: number;
  cachedCritMultiplier: number;
};

export async function computeCounterCache(
  ctx: QueryCtx | MutationCtx,
  serverId: Id<"servers">,
  scopePlayerId: string | undefined,
): Promise<CounterCacheValues> {
  const upgradeRows = await ctx.db
    .query("upgrades")
    .withIndex("by_server_scope_and_key", (q) =>
      q.eq("serverId", serverId).eq("scopePlayerId", scopePlayerId),
    )
    .collect();
  const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
  for (const row of upgradeRows) {
    ownedByKey[row.key as UpgradeKey] = row.owned;
  }
  const rollRows = await ctx.db
    .query("perkRolls")
    .withIndex("by_server_and_scope", (q) =>
      q.eq("serverId", serverId).eq("scopePlayerId", scopePlayerId),
    )
    .collect();
  const multipliers = effectiveMultipliers(rollRows);
  return {
    cachedClickPower: totalClickPower(ownedByKey, multipliers),
    cachedCps: totalCps(ownedByKey, multipliers),
    cachedCritChance: effectiveCritChance(rollRows),
    cachedCritMultiplier: effectiveCritMultiplier(rollRows),
  };
}

export async function recomputeAndPatchCache(
  ctx: MutationCtx,
  counter: Doc<"counter">,
  serverId: Id<"servers">,
  scopePlayerId: string | undefined,
): Promise<CounterCacheValues> {
  const values = await computeCounterCache(ctx, serverId, scopePlayerId);
  await ctx.db.patch(counter._id, values);
  return values;
}

export async function ensureCounterCache(
  ctx: MutationCtx,
  counter: Doc<"counter">,
  serverId: Id<"servers">,
  scopePlayerId: string | undefined,
): Promise<CounterCacheValues> {
  if (counter.cachedClickPower != null && counter.cachedCps != null) {
    return {
      cachedClickPower: counter.cachedClickPower,
      cachedCps: counter.cachedCps,
      cachedCritChance: counter.cachedCritChance ?? CRIT_CHANCE_BASE,
      cachedCritMultiplier: counter.cachedCritMultiplier ?? CRIT_MULT_BASE,
    };
  }
  return await recomputeAndPatchCache(ctx, counter, serverId, scopePlayerId);
}
