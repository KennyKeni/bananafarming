import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { totalClickPower, type UpgradeKey } from "./upgrades/config";
import { effectiveMultipliers } from "./perks/config";
import { attributeClick } from "./players";
import { resolveServerScope } from "./servers/scope";

async function getScopedCounter(
  ctx: QueryCtx | MutationCtx,
  serverId: Id<"servers">,
  scopePlayerId: string | undefined,
) {
  return await ctx.db
    .query("counter")
    .withIndex("by_server_and_scope", (q) =>
      q.eq("serverId", serverId).eq("scopePlayerId", scopePlayerId),
    )
    .first();
}

export const get = query({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    return await getScopedCounter(ctx, scope.serverId, scope.scopePlayerId);
  },
});

export const increment = mutation({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const now = Date.now();

    const upgradeRows = await ctx.db
      .query("upgrades")
      .withIndex("by_server_scope_and_key", (q) =>
        q.eq("serverId", scope.serverId).eq("scopePlayerId", scope.scopePlayerId),
      )
      .collect();
    const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
    for (const row of upgradeRows) {
      ownedByKey[row.key as UpgradeKey] = row.owned;
    }
    const perkRollRows = await ctx.db
      .query("perkRolls")
      .withIndex("by_server_and_scope", (q) =>
        q.eq("serverId", scope.serverId).eq("scopePlayerId", scope.scopePlayerId),
      )
      .collect();
    const multipliers = effectiveMultipliers(perkRollRows);
    const gain = totalClickPower(ownedByKey, multipliers);

    const existing = await getScopedCounter(ctx, scope.serverId, scope.scopePlayerId);
    if (existing) {
      await ctx.db.patch(existing._id, { count: existing.count + gain });
    } else {
      await ctx.db.insert("counter", {
        count: gain,
        serverId: scope.serverId,
        scopePlayerId: scope.scopePlayerId,
      });
    }
    await attributeClick(ctx, {
      playerId: args.playerId,
      serverId: scope.serverId,
      gain,
      now,
    });
  },
});

export const reset = mutation({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const existing = await getScopedCounter(ctx, scope.serverId, scope.scopePlayerId);
    if (existing) {
      await ctx.db.patch(existing._id, { count: 0 });
    }
    const upgrades = await ctx.db
      .query("upgrades")
      .withIndex("by_server_scope_and_key", (q) =>
        q.eq("serverId", scope.serverId).eq("scopePlayerId", scope.scopePlayerId),
      )
      .collect();
    for (const row of upgrades) {
      await ctx.db.delete(row._id);
    }
  },
});
