import { v, ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { generateName, hashPlayerId, validateName } from "./players/names";
import { resolveWritableScope } from "./servers/scope";

const MAX_NAME_ATTEMPTS = 8;
const RANK_SCAN_LIMIT = 5000;
const ACTIVE_WINDOW_MS = 90_000;

export async function findOrCreatePlayer(
  ctx: MutationCtx,
  playerId: string,
): Promise<Doc<"players">> {
  const existing = await ctx.db
    .query("players")
    .withIndex("by_playerId", (q) => q.eq("playerId", playerId))
    .first();
  if (existing) return existing;

  for (let attempt = 0; attempt < MAX_NAME_ATTEMPTS; attempt++) {
    const name = generateName(playerId, attempt);
    const collision = await ctx.db
      .query("players")
      .withIndex("by_name", (q) => q.eq("name", name))
      .first();
    if (!collision) {
      const _id = await ctx.db.insert("players", {
        playerId,
        name,
        clickBananas: 0,
        clickCount: 0,
      });
      const row = await ctx.db.get(_id);
      if (!row) throw new Error("player insert vanished");
      return row;
    }
  }
  throw new Error("could not generate a unique name");
}

export async function getProfile(
  ctx: QueryCtx | MutationCtx,
  playerId: string,
  serverId: Id<"servers">,
): Promise<Doc<"playerServerProfiles"> | null> {
  return await ctx.db
    .query("playerServerProfiles")
    .withIndex("by_player_and_server", (q) =>
      q.eq("playerId", playerId).eq("serverId", serverId),
    )
    .first();
}

export async function ensureProfile(
  ctx: MutationCtx,
  playerId: string,
  serverId: Id<"servers">,
  now: number = Date.now(),
): Promise<Doc<"playerServerProfiles">> {
  await findOrCreatePlayer(ctx, playerId);
  const existing = await getProfile(ctx, playerId, serverId);
  if (existing) return existing;
  const _id = await ctx.db.insert("playerServerProfiles", {
    playerId,
    serverId,
    clickBananas: 0,
    clickCount: 0,
    joinedAt: now,
  });
  const row = await ctx.db.get(_id);
  if (!row) throw new Error("profile vanished");
  return row;
}

export async function attributeClick(
  ctx: MutationCtx,
  args: {
    playerId: string;
    serverId: Id<"servers">;
    gain: number;
    clicks?: number;
    now?: number;
  },
): Promise<void> {
  const now = args.now ?? Date.now();
  const clicks = args.clicks ?? 1;
  const profile = await ensureProfile(ctx, args.playerId, args.serverId, now);
  await ctx.db.patch(profile._id, {
    clickBananas: profile.clickBananas + args.gain,
    clickCount: profile.clickCount + clicks,
    lastClickAt: now,
  });
}

export const ensure = mutation({
  args: { playerId: v.string(), serverCode: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveWritableScope(ctx, args);
    return await ensureProfile(ctx, args.playerId, scope.serverId);
  },
});

async function resolveUniqueProfileName(
  ctx: MutationCtx,
  serverId: Id<"servers">,
  playerId: string,
  desired: string,
): Promise<string> {
  const sameServer = await ctx.db
    .query("playerServerProfiles")
    .withIndex("by_server_and_player", (q) => q.eq("serverId", serverId))
    .collect();
  const taken = new Map<string, string>();
  for (const p of sameServer) {
    if (p.name) taken.set(p.name, p.playerId);
  }
  const existingOwner = taken.get(desired);
  if (!existingOwner || existingOwner === playerId) return desired;

  const hash = hashPlayerId(`${playerId}:${desired}`);
  for (let attempt = 1; attempt < MAX_NAME_ATTEMPTS; attempt++) {
    const extra = (hash + attempt) & 0xff;
    const candidate = `${desired}${extra.toString(16).padStart(2, "0")}`;
    const owner = taken.get(candidate);
    if (!owner || owner === playerId) return candidate;
  }
  throw new ConvexError({ code: "name_collision" });
}

export const claim = mutation({
  args: {
    playerId: v.string(),
    serverCode: v.string(),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    if (!validateName(args.name)) {
      throw new ConvexError({ code: "invalid_name" });
    }
    const scope = await resolveWritableScope(ctx, args);
    await findOrCreatePlayer(ctx, args.playerId);
    const existing = await getProfile(ctx, args.playerId, scope.serverId);
    if (existing?.nameClaimedAt != null) {
      throw new ConvexError({ code: "already_claimed" });
    }
    const finalName = await resolveUniqueProfileName(
      ctx,
      scope.serverId,
      args.playerId,
      args.name,
    );
    const now = Date.now();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: finalName,
        nameClaimedAt: now,
      });
      const updated = await ctx.db.get(existing._id);
      if (!updated) throw new Error("profile vanished");
      return updated;
    }

    const _id = await ctx.db.insert("playerServerProfiles", {
      playerId: args.playerId,
      serverId: scope.serverId,
      name: finalName,
      nameClaimedAt: now,
      clickBananas: 0,
      clickCount: 0,
      joinedAt: now,
    });
    const row = await ctx.db.get(_id);
    if (!row) throw new Error("profile vanished");
    return row;
  },
});

export const me = query({
  args: { playerId: v.string(), serverCode: v.string() },
  handler: async (ctx, args) => {
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", args.serverCode))
      .first();
    if (!server) return null;
    return await getProfile(ctx, args.playerId, server._id);
  },
});

export const heartbeat = mutation({
  args: { playerId: v.string(), serverCode: v.string() },
  handler: async (ctx, args) => {
    const scope = await resolveWritableScope(ctx, args);
    const profile = await ensureProfile(ctx, args.playerId, scope.serverId);
    const now = Date.now();
    await ctx.db.patch(profile._id, { lastSeenAt: now });
    return now;
  },
});

export const activeCount = query({
  args: { serverCode: v.string() },
  handler: async (ctx, { serverCode }) => {
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", serverCode))
      .first();
    if (!server) return 0;
    const cutoff = Date.now() - ACTIVE_WINDOW_MS;
    const recent = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_server_and_lastSeen", (q) =>
        q.eq("serverId", server._id).gte("lastSeenAt", cutoff),
      )
      .collect();
    return recent.length;
  },
});

export const topLeaderboard = query({
  args: { playerId: v.string(), serverCode: v.string() },
  handler: async (ctx, args) => {
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", args.serverCode))
      .first();
    if (!server) return { top: [], you: null };

    const topProfiles = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_server_and_bananas", (q) =>
        q.eq("serverId", server._id),
      )
      .order("desc")
      .take(10);
    // A playerId is the player's only credential, so never send one to other
    // clients.
    const top = topProfiles.map((p) => ({
      id: p._id,
      name: p.name,
      clickBananas: p.clickBananas,
      isYou: p.playerId === args.playerId,
    }));

    const myProfile = await getProfile(ctx, args.playerId, server._id);
    if (!myProfile) return { top, you: null };

    const topIndex = top.findIndex((p) => p.isYou);
    if (topIndex !== -1) {
      return {
        top,
        you: {
          rank: topIndex + 1,
          name: myProfile.name ?? null,
          clickBananas: myProfile.clickBananas,
          clickCount: myProfile.clickCount,
        },
      };
    }

    const higher = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_server_and_bananas", (q) =>
        q
          .eq("serverId", server._id)
          .gt("clickBananas", myProfile.clickBananas),
      )
      .take(RANK_SCAN_LIMIT + 1);
    const rank = higher.length > RANK_SCAN_LIMIT ? null : higher.length + 1;
    return {
      top,
      you: {
        rank,
        name: myProfile.name ?? null,
        clickBananas: myProfile.clickBananas,
        clickCount: myProfile.clickCount,
      },
    };
  },
});
