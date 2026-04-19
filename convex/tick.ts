import { internalMutation } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { totalCps, type UpgradeKey } from "./upgrades/config";
import { effectiveMultipliers } from "./perks/config";

async function tickScope(
  ctx: MutationCtx,
  serverId: Id<"servers">,
  scopePlayerId: string | undefined,
) {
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
  const cps = totalCps(ownedByKey, multipliers);
  if (cps <= 0) return;
  const counter = await ctx.db
    .query("counter")
    .withIndex("by_server_and_scope", (q) =>
      q.eq("serverId", serverId).eq("scopePlayerId", scopePlayerId),
    )
    .first();
  if (!counter) return;
  await ctx.db.patch(counter._id, { count: counter.count + cps });
}

async function distinctScopePlayerIds(
  ctx: MutationCtx,
  serverId: Id<"servers">,
): Promise<string[]> {
  const rows = await ctx.db
    .query("upgrades")
    .withIndex("by_server_scope_and_key", (q) => q.eq("serverId", serverId))
    .collect();
  const set = new Set<string>();
  for (const r of rows) {
    if (r.scopePlayerId !== undefined) set.add(r.scopePlayerId);
  }
  return [...set];
}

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
      await ctx.db.patch(legacyCounter._id, { count: legacyCounter.count + cps });
      return;
    }

    for (const server of servers) {
      if (server.mode === "communal") {
        await tickScope(ctx, server._id, undefined);
      } else {
        const scopes = await distinctScopePlayerIds(ctx, server._id);
        for (const scope of scopes) {
          await tickScope(ctx, server._id, scope);
        }
      }
    }
  },
});
