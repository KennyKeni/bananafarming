import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { ensureProfile } from "./players";

const CODE_REGEX = /^[a-z0-9-]{4,12}$/;
const NAME_MIN = 1;
const NAME_MAX = 40;
const LIST_LIMIT = 50;

// Password is hashed with sha256(salt:password). This is a toy-grade hash —
// fine for casual gating but not bcrypt-strong. Upgrade before serious use.
declare const crypto: {
  subtle: { digest: (algo: string, data: Uint8Array) => Promise<ArrayBuffer> };
  getRandomValues: <T extends Uint8Array>(arr: T) => T;
};
declare class TextEncoder {
  encode(input: string): Uint8Array;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(salt: string, password: string): Promise<string> {
  return sha256Hex(`${salt}:${password}`);
}

async function uniqueCode(ctx: MutationCtx): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const candidate = randomHex(4);
    const existing = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", candidate))
      .first();
    if (!existing) return candidate;
  }
  throw new ConvexError({ code: "could_not_generate_code" });
}

async function countMembers(
  ctx: QueryCtx | MutationCtx,
  serverId: Id<"servers">,
): Promise<number> {
  const profiles = await ctx.db
    .query("playerServerProfiles")
    .withIndex("by_server_and_player", (q) => q.eq("serverId", serverId))
    .collect();
  return profiles.length;
}

export const create = mutation({
  args: {
    playerId: v.string(),
    code: v.optional(v.string()),
    name: v.string(),
    mode: v.union(v.literal("communal"), v.literal("independent")),
    isPublic: v.boolean(),
    password: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const trimmedName = args.name.trim();
    if (trimmedName.length < NAME_MIN || trimmedName.length > NAME_MAX) {
      throw new ConvexError({ code: "invalid_name" });
    }
    const code = args.code ?? (await uniqueCode(ctx));
    if (!CODE_REGEX.test(code)) {
      throw new ConvexError({ code: "invalid_code", serverCode: code });
    }
    const existing = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (existing) {
      throw new ConvexError({ code: "duplicate_code", serverCode: code });
    }

    const hasPassword = args.password !== undefined && args.password.length > 0;
    const passwordSalt = hasPassword ? randomHex(16) : undefined;
    const passwordHash =
      hasPassword && passwordSalt
        ? await hashPassword(passwordSalt, args.password!)
        : undefined;

    const serverId = await ctx.db.insert("servers", {
      code,
      name: trimmedName,
      mode: args.mode,
      isPublic: args.isPublic,
      passwordHash,
      passwordSalt,
      createdByPlayerId: args.playerId,
      createdAt: Date.now(),
    });

    await ensureProfile(ctx, args.playerId, serverId);
    return { code };
  },
});

export const join = mutation({
  args: {
    playerId: v.string(),
    code: v.string(),
    password: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();
    if (!server) {
      throw new ConvexError({ code: "unknown_server", serverCode: args.code });
    }
    if (server.passwordHash && server.passwordSalt) {
      if (!args.password) {
        throw new ConvexError({ code: "password_required" });
      }
      const provided = await hashPassword(server.passwordSalt, args.password);
      if (provided !== server.passwordHash) {
        throw new ConvexError({ code: "wrong_password" });
      }
    }
    await ensureProfile(ctx, args.playerId, server._id);
    return { ok: true as const, code: server.code };
  },
});

function toServerSummary(server: Doc<"servers">) {
  return {
    code: server.code,
    name: server.name,
    mode: server.mode,
    isPublic: server.isPublic,
    hasPassword: !!server.passwordHash,
    createdAt: server.createdAt,
  };
}

function toPublicSummary(server: Doc<"servers">, memberCount: number) {
  return { ...toServerSummary(server), memberCount };
}

// Does NOT include memberCount — this query is subscribed by every client via
// ServerContext, and reading playerServerProfiles would re-fire it on every
// click/heartbeat globally. Callers that need memberCount use listPublic or
// myMemberships, which are modal-only subscriptions.
export const getByCode = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (!server) return null;
    return toServerSummary(server);
  },
});

export const listPublic = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    const cap = Math.min(limit ?? LIST_LIMIT, LIST_LIMIT);
    const rows = await ctx.db
      .query("servers")
      .withIndex("by_public_and_created", (q) => q.eq("isPublic", true))
      .order("desc")
      .take(cap);
    const withCounts = await Promise.all(
      rows.map(async (r) => toPublicSummary(r, await countMembers(ctx, r._id))),
    );
    withCounts.sort((a, b) => {
      if (a.code === "public") return -1;
      if (b.code === "public") return 1;
      return b.createdAt - a.createdAt;
    });
    return withCounts;
  },
});

export const myMemberships = query({
  args: { playerId: v.string() },
  handler: async (ctx, { playerId }) => {
    const profiles = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_player_and_server", (q) => q.eq("playerId", playerId))
      .collect();
    const summaries = await Promise.all(
      profiles.map(async (p) => {
        const server = await ctx.db.get(p.serverId);
        if (!server) return null;
        const memberCount = await countMembers(ctx, server._id);
        return {
          ...toPublicSummary(server, memberCount),
          joinedAt: p.joinedAt,
          lastSeenAt: p.lastSeenAt ?? null,
        };
      }),
    );
    return summaries.filter(
      (s): s is NonNullable<typeof s> => s !== null,
    );
  },
});

export const leave = mutation({
  args: { playerId: v.string(), code: v.string() },
  handler: async (ctx, args) => {
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();
    if (!server) {
      throw new ConvexError({ code: "unknown_server", serverCode: args.code });
    }
    const profile = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_player_and_server", (q) =>
        q.eq("playerId", args.playerId).eq("serverId", server._id),
      )
      .first();
    if (profile) await ctx.db.delete(profile._id);

    if (server.mode === "independent") {
      const counters = await ctx.db
        .query("counter")
        .withIndex("by_server_and_scope", (q) =>
          q.eq("serverId", server._id).eq("scopePlayerId", args.playerId),
        )
        .collect();
      for (const c of counters) await ctx.db.delete(c._id);

      const upgrades = await ctx.db
        .query("upgrades")
        .withIndex("by_server_scope_and_key", (q) =>
          q.eq("serverId", server._id).eq("scopePlayerId", args.playerId),
        )
        .collect();
      for (const u of upgrades) await ctx.db.delete(u._id);

      const rolls = await ctx.db
        .query("perkRolls")
        .withIndex("by_server_and_scope", (q) =>
          q.eq("serverId", server._id).eq("scopePlayerId", args.playerId),
        )
        .collect();
      for (const r of rolls) await ctx.db.delete(r._id);
    }
    return { ok: true as const };
  },
});
