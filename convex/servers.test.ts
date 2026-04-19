import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";

describe("servers schema", () => {
  test("can insert a server row with all required fields", async () => {
    const t = convexTest(schema);
    const id = await t.run(async (ctx) =>
      ctx.db.insert("servers", {
        code: "public",
        name: "Public Farm",
        mode: "communal" as const,
        isPublic: true,
        createdAt: Date.now(),
      }),
    );
    expect(id).toBeDefined();
  });

  test("by_code index finds server by code", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("servers", {
        code: "public",
        name: "Public",
        mode: "communal" as const,
        isPublic: true,
        createdAt: 1,
      });
      await ctx.db.insert("servers", {
        code: "alpha",
        name: "Alpha",
        mode: "independent" as const,
        isPublic: false,
        createdAt: 2,
      });
    });
    const found = await t.run(async (ctx) =>
      ctx.db
        .query("servers")
        .withIndex("by_code", (q) => q.eq("code", "alpha"))
        .first(),
    );
    expect(found?.name).toBe("Alpha");
    expect(found?.mode).toBe("independent");
  });

  test("can insert a playerServerProfile and find by (playerId, serverId)", async () => {
    const t = convexTest(schema);
    const { serverId, profileId } = await t.run(async (ctx) => {
      const serverId = await ctx.db.insert("servers", {
        code: "public",
        name: "Public",
        mode: "communal" as const,
        isPublic: true,
        createdAt: 1,
      });
      const profileId = await ctx.db.insert("playerServerProfiles", {
        playerId: "p-1",
        serverId,
        clickBananas: 0,
        clickCount: 0,
        joinedAt: 1,
      });
      return { serverId, profileId };
    });
    const found = await t.run(async (ctx) =>
      ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) =>
          q.eq("playerId", "p-1").eq("serverId", serverId),
        )
        .first(),
    );
    expect(found?._id).toBe(profileId);
  });

  test("counter accepts optional serverId/scopePlayerId", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      const serverId = await ctx.db.insert("servers", {
        code: "public",
        name: "Public",
        mode: "communal" as const,
        isPublic: true,
        createdAt: 1,
      });
      await ctx.db.insert("counter", { count: 0, serverId });
    });
    const row = await t.run(async (ctx) =>
      ctx.db.query("counter").first(),
    );
    expect(row?.serverId).toBeDefined();
    expect(row?.scopePlayerId).toBeUndefined();
  });

  test("upgrades accept optional serverId/scopePlayerId and index", async () => {
    const t = convexTest(schema);
    const serverId = await t.run(async (ctx) => {
      const serverId = await ctx.db.insert("servers", {
        code: "public",
        name: "Public",
        mode: "communal" as const,
        isPublic: true,
        createdAt: 1,
      });
      await ctx.db.insert("upgrades", {
        key: "cursor",
        owned: 3,
        serverId,
      });
      return serverId;
    });
    const row = await t.run(async (ctx) =>
      ctx.db
        .query("upgrades")
        .withIndex("by_server_scope_and_key", (q) =>
          q.eq("serverId", serverId).eq("scopePlayerId", undefined),
        )
        .first(),
    );
    expect(row?.key).toBe("cursor");
    expect(row?.owned).toBe(3);
  });

  test("perkRolls accept optional serverId/scopePlayerId", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      const serverId = await ctx.db.insert("servers", {
        code: "public",
        name: "Public",
        mode: "communal" as const,
        isPublic: true,
        createdAt: 1,
      });
      await ctx.db.insert("perkRolls", {
        target: "cursor",
        multiplier: 2,
        rolledAt: 5,
        playerId: "p-1",
        serverId,
      });
    });
    const row = await t.run(async (ctx) => ctx.db.query("perkRolls").first());
    expect(row?.serverId).toBeDefined();
  });
});
