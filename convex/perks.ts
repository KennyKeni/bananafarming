import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  LOOTBOX_COST,
  TARGETS,
  effectiveMultipliers,
  pickLootboxRoll,
  type PerkTarget,
} from "./perks/config";
import { resolveServerScope } from "./servers/scope";

export const multipliers = query({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const rows = await ctx.db
      .query("perkRolls")
      .withIndex("by_server_and_scope", (q) =>
        q
          .eq("serverId", scope.serverId)
          .eq("scopePlayerId", scope.scopePlayerId),
      )
      .collect();
    return effectiveMultipliers(rows);
  },
});

export const recentRolls = query({
  args: {
    serverCode: v.string(),
    playerId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const cap = args.limit ?? 20;
    const rows = await ctx.db
      .query("perkRolls")
      .withIndex("by_server_and_scope", (q) =>
        q
          .eq("serverId", scope.serverId)
          .eq("scopePlayerId", scope.scopePlayerId),
      )
      .collect();
    rows.sort((a, b) => b.rolledAt - a.rolledAt);
    return rows.slice(0, cap).map((r) => ({
      target: r.target,
      multiplier: r.multiplier,
      rolledAt: r.rolledAt,
      playerId: r.playerId,
    }));
  },
});

export const lootboxCost = query({
  args: {},
  handler: async () => {
    return { cost: LOOTBOX_COST };
  },
});

export const openLootbox = mutation({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const counter = await ctx.db
      .query("counter")
      .withIndex("by_server_and_scope", (q) =>
        q
          .eq("serverId", scope.serverId)
          .eq("scopePlayerId", scope.scopePlayerId),
      )
      .first();
    if (!counter) {
      throw new ConvexError({
        code: "insufficient_funds",
        cost: LOOTBOX_COST,
        have: 0,
      });
    }
    if (counter.count < LOOTBOX_COST) {
      throw new ConvexError({
        code: "insufficient_funds",
        cost: LOOTBOX_COST,
        have: counter.count,
      });
    }

    await ctx.db.patch(counter._id, { count: counter.count - LOOTBOX_COST });

    const rolled = pickLootboxRoll(Math.random(), Math.random());
    await ctx.db.insert("perkRolls", {
      target: rolled.target,
      multiplier: rolled.multiplier,
      rolledAt: Date.now(),
      playerId: args.playerId,
      serverId: scope.serverId,
      scopePlayerId: scope.scopePlayerId,
    });

    return rolled;
  },
});

export const resetRolls = mutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("perkRolls").collect();
    for (const r of rows) {
      await ctx.db.delete(r._id);
    }
    return { cleared: rows.length };
  },
});

export const _targets: readonly PerkTarget[] = TARGETS;
