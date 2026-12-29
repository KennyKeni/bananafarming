import { v, ConvexError } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { attributeClick } from "./players";
import { resolveServerScope, resolveWritableScope } from "./servers/scope";
import {
  computeCounterCache,
  ensureCounterCache,
  settleCounter,
} from "./counterCache";
import { CRIT_CHANCE_BASE, CRIT_MULT_BASE } from "./perks/config";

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

    const scope = await resolveWritableScope(ctx, args);
    const now = Date.now();

    const unsettled = await getScopedCounter(
      ctx,
      scope.serverId,
      scope.scopePlayerId,
    );
    const existing = unsettled && (await settleCounter(ctx, unsettled));

    let clickPower: number;
    let critChance: number;
    let critMultiplier: number;
    if (existing) {
      const cache = await ensureCounterCache(
        ctx,
        existing,
        scope.serverId,
        scope.scopePlayerId,
      );
      clickPower = cache.cachedClickPower;
      critChance = cache.cachedCritChance;
      critMultiplier = cache.cachedCritMultiplier;
    } else {
      const cache = await computeCounterCache(
        ctx,
        scope.serverId,
        scope.scopePlayerId,
      );
      clickPower = cache.cachedClickPower;
      critChance = cache.cachedCritChance;
      critMultiplier = cache.cachedCritMultiplier;
    }

    let crits = 0;
    if (critChance > 0) {
      for (let i = 0; i < clicks; i++) {
        if (Math.random() < critChance) crits++;
      }
    }
    const critGain = clickPower * critMultiplier;
    const added = (clicks - crits) * clickPower + crits * critGain;

    if (existing) {
      await ctx.db.patch(existing._id, { count: existing.count + added });
    } else {
      const cache = await computeCounterCache(
        ctx,
        scope.serverId,
        scope.scopePlayerId,
      );
      await ctx.db.insert("counter", {
        count: added,
        tickedAt: now,
        cachedClickPower: cache.cachedClickPower,
        cachedCps: cache.cachedCps,
        cachedCritChance: cache.cachedCritChance,
        cachedCritMultiplier: cache.cachedCritMultiplier,
        serverId: scope.serverId,
        scopePlayerId: scope.scopePlayerId,
      });
    }

    await attributeClick(ctx, {
      playerId: args.playerId,
      serverId: scope.serverId,
      gain: added,
      clicks,
      now,
    });

    return { added, crits, critGain };
  },
});

// Internal: run it with `bunx convex run`, never from a client.
export const reset = internalMutation({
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
        tickedAt: Date.now(),
        cachedClickPower: 1,
        cachedCps: 0,
        cachedCritChance: CRIT_CHANCE_BASE,
        cachedCritMultiplier: CRIT_MULT_BASE,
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
