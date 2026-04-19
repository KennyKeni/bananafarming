import { v, ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { attributeClick } from "./players";
import { resolveServerScope } from "./servers/scope";
import { computeCounterCache, ensureCounterCache } from "./counterCache";

const MAX_BATCH_CLICKS = 50;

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
  args: {
    serverCode: v.string(),
    playerId: v.string(),
    count: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const clicks = args.count ?? 1;
    if (!Number.isInteger(clicks) || clicks < 1 || clicks > MAX_BATCH_CLICKS) {
      throw new ConvexError({ code: "invalid_count" });
    }

    const scope = await resolveServerScope(ctx, args);
    const now = Date.now();

    const existing = await getScopedCounter(
      ctx,
      scope.serverId,
      scope.scopePlayerId,
    );

    let gain: number;
    if (existing) {
      const cache = await ensureCounterCache(
        ctx,
        existing,
        scope.serverId,
        scope.scopePlayerId,
      );
      gain = cache.cachedClickPower * clicks;
      await ctx.db.patch(existing._id, { count: existing.count + gain });
    } else {
      const cache = await computeCounterCache(
        ctx,
        scope.serverId,
        scope.scopePlayerId,
      );
      gain = cache.cachedClickPower * clicks;
      await ctx.db.insert("counter", {
        count: gain,
        cachedClickPower: cache.cachedClickPower,
        cachedCps: cache.cachedCps,
        serverId: scope.serverId,
        scopePlayerId: scope.scopePlayerId,
      });
    }

    await attributeClick(ctx, {
      playerId: args.playerId,
      serverId: scope.serverId,
      gain,
      clicks,
      now,
    });
  },
});

export const reset = mutation({
  args: { serverCode: v.string(), playerId: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveServerScope(ctx, args);
    const existing = await getScopedCounter(
      ctx,
      scope.serverId,
      scope.scopePlayerId,
    );
    if (existing) {
      await ctx.db.patch(existing._id, {
        count: 0,
        cachedClickPower: 1,
        cachedCps: 0,
      });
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
