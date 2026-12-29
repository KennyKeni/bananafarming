import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  servers: defineTable({
    code: v.string(),
    name: v.string(),
    mode: v.union(v.literal("communal"), v.literal("independent")),
    passwordHash: v.optional(v.string()),
    passwordSalt: v.optional(v.string()),
    isPublic: v.boolean(),
    createdByPlayerId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_public_and_created", ["isPublic", "createdAt"]),
  playerServerProfiles: defineTable({
    playerId: v.string(),
    serverId: v.id("servers"),
    name: v.optional(v.string()),
    nameClaimedAt: v.optional(v.number()),
    clickBananas: v.number(),
    clickCount: v.number(),
    lastSeenAt: v.optional(v.number()),
    lastClickAt: v.optional(v.number()),
    joinedAt: v.number(),
  })
    .index("by_player_and_server", ["playerId", "serverId"])
    .index("by_server_and_player", ["serverId", "playerId"])
    .index("by_server_and_bananas", ["serverId", "clickBananas"])
    .index("by_server_and_lastSeen", ["serverId", "lastSeenAt"]),
  counter: defineTable({
    count: v.number(),
    tickedAt: v.optional(v.number()),
    cachedClickPower: v.optional(v.number()),
    cachedCps: v.optional(v.number()),
    cachedCritChance: v.optional(v.number()),
    cachedCritMultiplier: v.optional(v.number()),
    serverId: v.optional(v.id("servers")),
    scopePlayerId: v.optional(v.string()),
  }).index("by_server_and_scope", ["serverId", "scopePlayerId"]),
  upgrades: defineTable({
    key: v.string(),
    owned: v.number(),
    serverId: v.optional(v.id("servers")),
    scopePlayerId: v.optional(v.string()),
  })
    .index("by_key", ["key"])
    .index("by_server_scope_and_key", ["serverId", "scopePlayerId", "key"]),
  perks: defineTable({
    key: v.string(),
    owned: v.number(),
  }).index("by_key", ["key"]),
  perkRolls: defineTable({
    target: v.string(),
    multiplier: v.number(),
    rolledAt: v.number(),
    playerId: v.string(),
    serverId: v.optional(v.id("servers")),
    scopePlayerId: v.optional(v.string()),
  })
    .index("by_target", ["target"])
    .index("by_rolledAt", ["rolledAt"])
    .index("by_server_and_scope", ["serverId", "scopePlayerId"]),
  players: defineTable({
    playerId: v.string(),
    name: v.string(),
    clickBananas: v.number(),
    clickCount: v.number(),
    nameClaimedAt: v.optional(v.number()),
    lastSeenAt: v.optional(v.number()),
    lastClickAt: v.optional(v.number()),
  })
    .index("by_playerId", ["playerId"])
    .index("by_name", ["name"])
    .index("by_clickBananas", ["clickBananas"])
    .index("by_lastSeenAt", ["lastSeenAt"]),
});
