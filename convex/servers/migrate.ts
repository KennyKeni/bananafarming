import { internalMutation } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const PUBLIC_CODE = "public";
const SOLO_CODE = "solo";

async function upsertServer(
  ctx: MutationCtx,
  spec: {
    code: string;
    name: string;
    mode: "communal" | "independent";
  },
): Promise<Id<"servers">> {
  const existing = await ctx.db
    .query("servers")
    .withIndex("by_code", (q) => q.eq("code", spec.code))
    .first();
  if (existing) return existing._id;
  return await ctx.db.insert("servers", {
    code: spec.code,
    name: spec.name,
    mode: spec.mode,
    isPublic: true,
    createdAt: Date.now(),
  });
}

export const migrateLegacyToPublic = internalMutation({
  args: {},
  handler: async (ctx) => {
    const publicId = await upsertServer(ctx, {
      code: PUBLIC_CODE,
      name: "Public Farm",
      mode: "communal",
    });
    const soloId = await upsertServer(ctx, {
      code: SOLO_CODE,
      name: "Solo Farm",
      mode: "independent",
    });
    let counterAttached = 0;
    let upgradesAttached = 0;
    let rollsAttached = 0;
    let profilesCreated = 0;

    const counters = await ctx.db.query("counter").collect();
    for (const row of counters) {
      if (row.serverId) continue;
      await ctx.db.patch(row._id, { serverId: publicId });
      counterAttached++;
    }

    const upgrades = await ctx.db.query("upgrades").collect();
    for (const row of upgrades) {
      if (row.serverId) continue;
      await ctx.db.patch(row._id, { serverId: publicId });
      upgradesAttached++;
    }

    const rolls = await ctx.db.query("perkRolls").collect();
    for (const row of rolls) {
      if (row.serverId) continue;
      await ctx.db.patch(row._id, { serverId: publicId });
      rollsAttached++;
    }

    const players = await ctx.db.query("players").collect();
    for (const p of players) {
      const existingProfile = await ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) =>
          q.eq("playerId", p.playerId).eq("serverId", publicId),
        )
        .first();
      if (existingProfile) continue;
      await ctx.db.insert("playerServerProfiles", {
        playerId: p.playerId,
        serverId: publicId,
        name: p.name,
        nameClaimedAt: p.nameClaimedAt,
        clickBananas: p.clickBananas,
        clickCount: p.clickCount,
        lastSeenAt: p.lastSeenAt,
        lastClickAt: p.lastClickAt,
        joinedAt: Date.now(),
      });
      profilesCreated++;
    }

    return {
      publicServerId: publicId,
      soloServerId: soloId,
      counterAttached,
      upgradesAttached,
      rollsAttached,
      profilesCreated,
    };
  },
});
