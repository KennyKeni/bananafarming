import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { UPGRADES, costAt, getUpgrade } from "./upgrades/config";
import { resolveServerScope, resolveWritableScope } from "./servers/scope";
import { recomputeAndPatchCache, settleCounter } from "./counterCache";

export const list = query({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const rows = await ctx.db
      .query("upgrades")
      .withIndex("by_server_scope_and_key", (q) =>
        q.eq("serverId", scope.serverId).eq("scopePlayerId", scope.scopePlayerId),
      )
      .collect();
    const ownedByKey: Record<string, number> = {};
    for (const row of rows) {
      ownedByKey[row.key] = row.owned;
    }
    const result: Record<string, { owned: number; cost: number }> = {};
    for (const u of UPGRADES) {
      const owned = ownedByKey[u.key] ?? 0;
      result[u.key] = {
        owned,
        cost: costAt(u.baseCost, owned, u.costMultiplier),
      };
    }
    return result;
  },
});

export const buy = mutation({
  args: { serverCode: v.string(), playerId: v.string(), key: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveWritableScope(ctx, args);
    const { key } = args;
    const config = getUpgrade(key);
    if (!config) {
      throw new ConvexError({ code: "unknown_upgrade", key });
    }
    const unsettled = await ctx.db
      .query("counter")
      .withIndex("by_server_and_scope", (q) =>
        q.eq("serverId", scope.serverId).eq("scopePlayerId", scope.scopePlayerId),
      )
      .first();
    const counter = unsettled && (await settleCounter(ctx, unsettled));
    const currentCount = counter?.count ?? 0;
    const row = await ctx.db
      .query("upgrades")
      .withIndex("by_server_scope_and_key", (q) =>
        q
          .eq("serverId", scope.serverId)
          .eq("scopePlayerId", scope.scopePlayerId)
          .eq("key", key),
      )
      .first();
    const owned = row?.owned ?? 0;
    const cost = costAt(config.baseCost, owned, config.costMultiplier);
    if (currentCount < cost) {
      throw new ConvexError({
        code: "insufficient_funds",
        key,
        cost,
        have: currentCount,
      });
    }
    if (!counter) {
      throw new ConvexError({ code: "no_counter" });
    }
    await ctx.db.patch(counter._id, { count: currentCount - cost });
    if (row) {
      await ctx.db.patch(row._id, { owned: owned + 1 });
    } else {
      await ctx.db.insert("upgrades", {
        key,
        owned: 1,
        serverId: scope.serverId,
        scopePlayerId: scope.scopePlayerId,
      });
    }
    const refreshed = await ctx.db.get(counter._id);
    if (refreshed) {
      await recomputeAndPatchCache(
        ctx,
        refreshed,
        scope.serverId,
        scope.scopePlayerId,
      );
    }
  },
});
