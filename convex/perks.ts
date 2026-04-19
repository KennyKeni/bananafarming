import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  TARGETS,
  effectiveMultipliers,
  lootboxCostAt,
  pickLootboxRoll,
  type PerkTarget,
} from "./perks/config";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { resolveServerScope } from "./servers/scope";
import { recomputeAndPatchCache } from "./counterCache";

async function countPlayerRolls(
  ctx: QueryCtx | MutationCtx,
  serverId: Id<"servers">,
  scopePlayerId: string | undefined,
  playerId: string,
): Promise<number> {
  const rows = await ctx.db
    .query("perkRolls")
    .withIndex("by_server_and_scope", (q) =>
      q.eq("serverId", serverId).eq("scopePlayerId", scopePlayerId),
    )
    .collect();
  return rows.filter((r) => r.playerId === playerId).length;
}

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
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const opened = await countPlayerRolls(
      ctx,
      scope.serverId,
      scope.scopePlayerId,
      args.playerId,
    );
    return { cost: lootboxCostAt(opened) };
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
    const opened = await countPlayerRolls(
      ctx,
      scope.serverId,
      scope.scopePlayerId,
      args.playerId,
    );
    const cost = lootboxCostAt(opened);
    if (!counter) {
      throw new ConvexError({
        code: "insufficient_funds",
        cost,
        have: 0,
      });
    }
    if (counter.count < cost) {
      throw new ConvexError({
        code: "insufficient_funds",
        cost,
        have: counter.count,
      });
    }

    await ctx.db.patch(counter._id, { count: counter.count - cost });

    const rolled = pickLootboxRoll(Math.random(), Math.random());
    await ctx.db.insert("perkRolls", {
      target: rolled.target,
      multiplier: rolled.multiplier,
      rolledAt: Date.now(),
      playerId: args.playerId,
      serverId: scope.serverId,
      scopePlayerId: scope.scopePlayerId,
    });

    const refreshed = await ctx.db.get(counter._id);
    if (refreshed) {
      await recomputeAndPatchCache(
        ctx,
        refreshed,
        scope.serverId,
        scope.scopePlayerId,
      );
    }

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
    const counters = await ctx.db.query("counter").collect();
    for (const c of counters) {
      if (!c.serverId) continue;
      await recomputeAndPatchCache(ctx, c, c.serverId, c.scopePlayerId);
    }
    return { cleared: rows.length };
  },
});

export const resetPerks = mutation({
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
    for (const r of rows) {
      await ctx.db.delete(r._id);
    }
    if (rows.length > 0) {
      const counter = await ctx.db
        .query("counter")
        .withIndex("by_server_and_scope", (q) =>
          q
            .eq("serverId", scope.serverId)
            .eq("scopePlayerId", scope.scopePlayerId),
        )
        .first();
      if (counter) {
        await recomputeAndPatchCache(
          ctx,
          counter,
          scope.serverId,
          scope.scopePlayerId,
        );
      }
    }
    return { cleared: rows.length };
  },
});

export const _targets: readonly PerkTarget[] = TARGETS;
