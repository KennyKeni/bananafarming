import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { ADJECTIVES, ANIMALS } from "./players/names";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public" };

test("ensure creates a profile for this server", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const result = await t.mutation(api.players.ensure, {
    ...SC,
    playerId: "p-1",
  });
  expect(result.playerId).toBe("p-1");
  expect(result.clickBananas).toBe(0);
  expect(result.clickCount).toBe(0);
  expect(result.name).toBeUndefined();
});

test("ensure is idempotent", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const a = await t.mutation(api.players.ensure, { ...SC, playerId: "p-1" });
  const b = await t.mutation(api.players.ensure, { ...SC, playerId: "p-1" });
  expect(a._id).toBe(b._id);
});

test("ensure creates one profile per server for the same player", async () => {
  const t = convexTest(schema);
  await seedServer(t, { code: "public" });
  await seedServer(t, { code: "alpha" });
  const pub = await t.mutation(api.players.ensure, {
    serverCode: "public",
    playerId: "p-1",
  });
  const alpha = await t.mutation(api.players.ensure, {
    serverCode: "alpha",
    playerId: "p-1",
  });
  expect(pub._id).not.toBe(alpha._id);
  expect(pub.playerId).toBe(alpha.playerId);
});

test("topLeaderboard returns top 10 sorted by clickBananas desc", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    for (let i = 0; i < 12; i++) {
      await ctx.db.insert("playerServerProfiles", {
        playerId: `p-${i}`,
        serverId,
        name: `Player${i.toString().padStart(2, "0")}`,
        clickBananas: i * 10,
        clickCount: i,
        joinedAt: 1,
      });
    }
  });
  const result = await t.query(api.players.topLeaderboard, {
    ...SC,
    playerId: "p-0",
  });
  expect(result.top.length).toBe(10);
  expect(result.top[0].clickBananas).toBe(110);
  expect(result.top[9].clickBananas).toBe(20);
  expect(result.top[0].name).toBe("Player11");
});

test("topLeaderboard returns you with rank when in top 10", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    for (let i = 0; i < 5; i++) {
      await ctx.db.insert("playerServerProfiles", {
        playerId: `p-${i}`,
        serverId,
        name: `Player${i}`,
        clickBananas: i * 10,
        clickCount: i,
        joinedAt: 1,
      });
    }
  });
  const result = await t.query(api.players.topLeaderboard, {
    ...SC,
    playerId: "p-3",
  });
  expect(result.you).not.toBeNull();
  expect(result.you?.rank).toBe(2);
  expect(result.you?.name).toBe("Player3");
  expect(result.you?.clickBananas).toBe(30);
});

test("topLeaderboard returns you with rank when outside top 10", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    for (let i = 0; i < 15; i++) {
      await ctx.db.insert("playerServerProfiles", {
        playerId: `p-${i}`,
        serverId,
        name: `Player${i.toString().padStart(2, "0")}`,
        clickBananas: i * 10,
        clickCount: i,
        joinedAt: 1,
      });
    }
  });
  const result = await t.query(api.players.topLeaderboard, {
    ...SC,
    playerId: "p-2",
  });
  expect(result.top.length).toBe(10);
  expect(result.you).not.toBeNull();
  expect(result.you?.rank).toBe(13);
  expect(result.you?.clickBananas).toBe(20);
});

test("topLeaderboard is scoped per-server", async () => {
  const t = convexTest(schema);
  const pub = await seedServer(t, { code: "public" });
  const alpha = await seedServer(t, { code: "alpha" });
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId: pub,
      name: "Shared",
      clickBananas: 100,
      clickCount: 10,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId: alpha,
      name: "Shared",
      clickBananas: 5,
      clickCount: 2,
      joinedAt: 1,
    });
  });
  const pubResult = await t.query(api.players.topLeaderboard, {
    serverCode: "public",
    playerId: "p-1",
  });
  const alphaResult = await t.query(api.players.topLeaderboard, {
    serverCode: "alpha",
    playerId: "p-1",
  });
  expect(pubResult.top[0].clickBananas).toBe(100);
  expect(alphaResult.top[0].clickBananas).toBe(5);
});

test("claim sets name + nameClaimedAt on a profile", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const chosen = `${ADJECTIVES[1]}${ANIMALS[1]}42`;
  const result = await t.mutation(api.players.claim, {
    ...SC,
    playerId: "p-claim",
    name: chosen,
  });
  expect(result.name).toBe(chosen);
  expect(result.nameClaimedAt).toBeTypeOf("number");
});

test("claim creates the profile row if it does not exist yet", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const chosen = `${ADJECTIVES[2]}${ANIMALS[2]}33`;
  const result = await t.mutation(api.players.claim, {
    ...SC,
    playerId: "p-new",
    name: chosen,
  });
  expect(result.playerId).toBe("p-new");
  expect(result.name).toBe(chosen);
});

test("claim rejects names with invalid format", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await expect(
    t.mutation(api.players.claim, { ...SC, playerId: "p-1", name: "not-valid" }),
  ).rejects.toThrow();
});

test("claim rejects names using out-of-pool words", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await expect(
    t.mutation(api.players.claim, {
      ...SC,
      playerId: "p-1",
      name: "BogusOtter22",
    }),
  ).rejects.toThrow();
});

test("claim rejects a second claim for the same (player, server)", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const name1 = `${ADJECTIVES[3]}${ANIMALS[3]}44`;
  const name2 = `${ADJECTIVES[4]}${ANIMALS[4]}55`;
  await t.mutation(api.players.claim, {
    ...SC,
    playerId: "p-1",
    name: name1,
  });
  await expect(
    t.mutation(api.players.claim, { ...SC, playerId: "p-1", name: name2 }),
  ).rejects.toThrow();
});

test("claim allows the same player to claim different names on different servers", async () => {
  const t = convexTest(schema);
  await seedServer(t, { code: "public" });
  await seedServer(t, { code: "alpha" });
  const a = `${ADJECTIVES[5]}${ANIMALS[5]}66`;
  const b = `${ADJECTIVES[6]}${ANIMALS[6]}77`;
  await t.mutation(api.players.claim, {
    serverCode: "public",
    playerId: "p-1",
    name: a,
  });
  const res = await t.mutation(api.players.claim, {
    serverCode: "alpha",
    playerId: "p-1",
    name: b,
  });
  expect(res.name).toBe(b);
});

test("claim appends hex suffix when chosen name is already taken on the same server", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  const chosen = `${ADJECTIVES[5]}${ANIMALS[5]}66`;
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "someone-else",
      serverId,
      name: chosen,
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
  });
  const result = await t.mutation(api.players.claim, {
    ...SC,
    playerId: "p-collide",
    name: chosen,
  });
  expect(result.name).not.toBe(chosen);
  expect(result.name?.startsWith(chosen)).toBe(true);
  expect(result.name).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+\d{2}[0-9a-f]{2}$/);
});

test("me returns the profile when it exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(api.players.ensure, { ...SC, playerId: "p-1" });
  const me = await t.query(api.players.me, { ...SC, playerId: "p-1" });
  expect(me).not.toBeNull();
  expect(me?.playerId).toBe("p-1");
  expect(me?.nameClaimedAt).toBeUndefined();
});

test("me returns null when no profile exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const me = await t.query(api.players.me, {
    ...SC,
    playerId: "never-seen",
  });
  expect(me).toBeNull();
});

test("me reflects nameClaimedAt after claim", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const chosen = `${ADJECTIVES[6]}${ANIMALS[6]}77`;
  await t.mutation(api.players.claim, {
    ...SC,
    playerId: "p-me",
    name: chosen,
  });
  const me = await t.query(api.players.me, { ...SC, playerId: "p-me" });
  expect(me?.nameClaimedAt).toBeTypeOf("number");
  expect(me?.name).toBe(chosen);
});

test("heartbeat updates lastSeenAt on the profile", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(api.players.ensure, { ...SC, playerId: "p-hb" });
  const before = await t.query(api.players.me, { ...SC, playerId: "p-hb" });
  expect(before?.lastSeenAt).toBeUndefined();
  await t.mutation(api.players.heartbeat, { ...SC, playerId: "p-hb" });
  const after = await t.query(api.players.me, { ...SC, playerId: "p-hb" });
  expect(after?.lastSeenAt).toBeTypeOf("number");
});

test("heartbeat self-heals when profile is missing", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(api.players.heartbeat, { ...SC, playerId: "brand-new" });
  const me = await t.query(api.players.me, { ...SC, playerId: "brand-new" });
  expect(me).not.toBeNull();
  expect(me?.lastSeenAt).toBeTypeOf("number");
});

test("activeCount counts only profiles with recent lastSeenAt on that server", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  const now = Date.now();
  vi.setSystemTime(now);
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "active-1",
      serverId,
      name: "Active1",
      clickBananas: 0,
      clickCount: 0,
      lastSeenAt: now - 5_000,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "active-2",
      serverId,
      name: "Active2",
      clickBananas: 0,
      clickCount: 0,
      lastSeenAt: now - 20_000,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "stale",
      serverId,
      name: "Stale",
      clickBananas: 0,
      clickCount: 0,
      lastSeenAt: now - 120_000,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "never",
      serverId,
      name: "Never",
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
  });
  const count = await t.query(api.players.activeCount, SC);
  expect(count).toBe(2);
  vi.useRealTimers();
});

test("activeCount is scoped per-server", async () => {
  const t = convexTest(schema);
  const pub = await seedServer(t, { code: "public" });
  const alpha = await seedServer(t, { code: "alpha" });
  const now = Date.now();
  vi.setSystemTime(now);
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId: pub,
      clickBananas: 0,
      clickCount: 0,
      lastSeenAt: now,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-2",
      serverId: alpha,
      clickBananas: 0,
      clickCount: 0,
      lastSeenAt: now,
      joinedAt: 1,
    });
  });
  expect(await t.query(api.players.activeCount, { serverCode: "public" })).toBe(
    1,
  );
  expect(await t.query(api.players.activeCount, { serverCode: "alpha" })).toBe(
    1,
  );
  vi.useRealTimers();
});

test("topLeaderboard returns you=null for a player with no profile on this server", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "other",
      serverId,
      name: "Someone",
      clickBananas: 5,
      clickCount: 1,
      joinedAt: 1,
    });
  });
  const result = await t.query(api.players.topLeaderboard, {
    ...SC,
    playerId: "nobody",
  });
  expect(result.you).toBeNull();
  expect(result.top.length).toBe(1);
});

test("topLeaderboard never exposes player ids", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    for (const playerId of ["secret-me", "secret-other"]) {
      await ctx.db.insert("playerServerProfiles", {
        playerId,
        serverId,
        clickBananas: 1,
        clickCount: 1,
        joinedAt: 0,
      });
    }
  });
  const result = await t.query(api.players.topLeaderboard, {
    serverCode: "public",
    playerId: "secret-me",
  });
  expect(result.top.filter((p) => p.isYou)).toHaveLength(1);
  expect(JSON.stringify(result)).not.toContain("secret-");
});
