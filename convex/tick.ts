import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { totalCps, type UpgradeKey } from "./upgrades/config";
import { effectiveMultipliers } from "./perks/config";
import { ensureCounterCache } from "./counterCache";

async function distinctIndependentScopes(
  ctx: MutationCtx,
  serverId: Id<"servers">,
): Promise<string[]> {
  const rows = await ctx.db
    .query("counter")
    .withIndex("by_server_and_scope", (q) => q.eq("serverId", serverId))
    .collect();
  const set = new Set<string>();
  for (const r of rows) {
    if (r.scopePlayerId !== undefined) set.add(r.scopePlayerId);
  }
  return [...set];
}

export const tickScope = internalMutation({
  args: {
    serverId: v.id("servers"),
    scopePlayerId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const counter = await ctx.db
      .query("counter")
      .withIndex("by_server_and_scope", (q) =>
        q.eq("serverId", args.serverId).eq("scopePlayerId", args.scopePlayerId),
      )
      .first();
    if (!counter) return;
    const cache = await ensureCounterCache(
      ctx,
      counter,
      args.serverId,
      args.scopePlayerId,
    );
    if (cache.cachedCps <= 0) return;
    await ctx.db.patch(counter._id, {
      count: counter.count + cache.cachedCps,
    });
  },
});

export const tickOnce = internalMutation({
  args: {},
  handler: async (ctx) => {
    const servers: Doc<"servers">[] = await ctx.db.query("servers").collect();
    if (servers.length === 0) {
      const legacyCounter = await ctx.db.query("counter").first();
      if (!legacyCounter || legacyCounter.serverId != null) return;
      const rows = await ctx.db.query("upgrades").collect();
      const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
      for (const row of rows) ownedByKey[row.key as UpgradeKey] = row.owned;
      const rollRows = await ctx.db.query("perkRolls").collect();
      const multipliers = effectiveMultipliers(rollRows);
      const cps = totalCps(ownedByKey, multipliers);
      if (cps <= 0) return;
      await ctx.db.patch(legacyCounter._id, {
        count: legacyCounter.count + cps,
      });
      return;
    }

    for (const server of servers) {
      if (server.mode === "communal") {
        await ctx.scheduler.runAfter(0, internal.tick.tickScope, {
          serverId: server._id,
          scopePlayerId: undefined,
        });
      } else {
        const scopes = await distinctIndependentScopes(ctx, server._id);
        for (const scope of scopes) {
          await ctx.scheduler.runAfter(0, internal.tick.tickScope, {
            serverId: server._id,
            scopePlayerId: scope,
          });
        }
      }
    }
  },
});
