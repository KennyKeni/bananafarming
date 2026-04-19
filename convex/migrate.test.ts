import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";
import { internal } from "./_generated/api";

describe("migrateLegacyToPublic", () => {
  test("creates the public communal server if absent", async () => {
    const t = convexTest(schema);
    const result = await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    expect(result.publicServerId).toBeDefined();
    const row = await t.run(async (ctx) =>
      ctx.db
        .query("servers")
        .withIndex("by_code", (q) => q.eq("code", "public"))
        .first(),
    );
    expect(row?.mode).toBe("communal");
    expect(row?.isPublic).toBe(true);
  });

  test("creates the solo independent server if absent", async () => {
    const t = convexTest(schema);
    const result = await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    expect(result.soloServerId).toBeDefined();
    const row = await t.run(async (ctx) =>
      ctx.db
        .query("servers")
        .withIndex("by_code", (q) => q.eq("code", "solo"))
        .first(),
    );
    expect(row?.mode).toBe("independent");
    expect(row?.isPublic).toBe(true);
  });

  test("attaches legacy counter/upgrades/perkRolls to public server", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("counter", { count: 500 });
      await ctx.db.insert("upgrades", { key: "cursor", owned: 3 });
      await ctx.db.insert("perkRolls", {
        target: "cursor",
        multiplier: 2,
        rolledAt: 1,
        playerId: "p-1",
      });
    });
    const result = await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    expect(result.counterAttached).toBe(1);
    expect(result.upgradesAttached).toBe(1);
    expect(result.rollsAttached).toBe(1);
    const counter = await t.run(async (ctx) =>
      ctx.db.query("counter").first(),
    );
    expect(counter?.serverId).toBe(result.publicServerId);
    const upgrade = await t.run(async (ctx) =>
      ctx.db.query("upgrades").first(),
    );
    expect(upgrade?.serverId).toBe(result.publicServerId);
    const roll = await t.run(async (ctx) =>
      ctx.db.query("perkRolls").first(),
    );
    expect(roll?.serverId).toBe(result.publicServerId);
  });

  test("copies legacy player stats into profiles", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("players", {
        playerId: "p-1",
        name: "LegacyName",
        clickBananas: 100,
        clickCount: 50,
        nameClaimedAt: 1234,
        lastSeenAt: 5678,
      });
    });
    const result = await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    expect(result.profilesCreated).toBe(1);
    const profile = await t.run(async (ctx) =>
      ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) => q.eq("playerId", "p-1"))
        .first(),
    );
    expect(profile?.name).toBe("LegacyName");
    expect(profile?.clickBananas).toBe(100);
    expect(profile?.clickCount).toBe(50);
    expect(profile?.nameClaimedAt).toBe(1234);
    expect(profile?.lastSeenAt).toBe(5678);
    expect(profile?.serverId).toBe(result.publicServerId);
  });

  test("is idempotent when run twice", async () => {
    const t = convexTest(schema);
    await t.run(async (ctx) => {
      await ctx.db.insert("counter", { count: 100 });
      await ctx.db.insert("players", {
        playerId: "p-1",
        name: "L",
        clickBananas: 10,
        clickCount: 5,
      });
    });
    const first = await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    const second = await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    expect(first.counterAttached).toBe(1);
    expect(first.profilesCreated).toBe(1);
    expect(second.counterAttached).toBe(0);
    expect(second.profilesCreated).toBe(0);

    const profiles = await t.run(async (ctx) =>
      ctx.db.query("playerServerProfiles").collect(),
    );
    expect(profiles.length).toBe(1);
  });

  test("does not touch rows that already have serverId set", async () => {
    const t = convexTest(schema);
    const otherId = await t.run(async (ctx) =>
      ctx.db.insert("servers", {
        code: "other",
        name: "Other",
        mode: "communal",
        isPublic: true,
        createdAt: 1,
      }),
    );
    await t.run(async (ctx) => {
      await ctx.db.insert("counter", { count: 42, serverId: otherId });
    });
    await t.mutation(
      internal.servers.migrate.migrateLegacyToPublic,
      {},
    );
    const counter = await t.run(async (ctx) =>
      ctx.db.query("counter").first(),
    );
    expect(counter?.serverId).toBe(otherId);
  });
});
