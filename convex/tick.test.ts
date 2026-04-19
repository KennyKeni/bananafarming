import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public", playerId: "x" };

test("tickOnce is a no-op when no counter doc exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter).toBeNull();
});

test("tickOnce does not change count when totalCps is 0", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 42, serverId });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(42);
});

test("tickOnce adds totalCps from owned upgrades", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 100, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 2, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 1, serverId });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(114);
});

test("three sequential ticks accumulate correctly", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 100, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 2, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 1, serverId });
  });
  await t.mutation(internal.tick.tickOnce, {});
  await t.mutation(internal.tick.tickOnce, {});
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(142);
});

test("tickOnce ignores unknown upgrade keys in DB", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 5, serverId });
    await ctx.db.insert("upgrades", { key: "zzz", owned: 999, serverId });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(5);
});

test("tickOnce stacks perkRolls multipliers on the matching target", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 3, serverId });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "a",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 2,
      playerId: "b",
      serverId,
    });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(12);
});

test("tickOnce applies a 4x roll multiplicatively", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 1, serverId });
    await ctx.db.insert("perkRolls", {
      target: "grandma",
      multiplier: 4,
      rolledAt: 1,
      playerId: "a",
      serverId,
    });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(48);
});

test("tickOnce click-target rolls do not affect cps", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 3, serverId });
    await ctx.db.insert("perkRolls", {
      target: "click",
      multiplier: 2,
      rolledAt: 1,
      playerId: "a",
      serverId,
    });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(3);
});

test("tickOnce applies sub-1 multiplier (unlucky) to cps", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 1, serverId });
    await ctx.db.insert("perkRolls", {
      target: "grandma",
      multiplier: 0.5,
      rolledAt: 1,
      playerId: "a",
      serverId,
    });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(6);
});

test("tickOnce processes multiple servers independently (communal)", async () => {
  const t = convexTest(schema);
  const pub = await seedServer(t, { code: "public" });
  const alpha = await seedServer(t, { code: "alpha" });
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId: pub });
    await ctx.db.insert("counter", { count: 0, serverId: alpha });
    await ctx.db.insert("upgrades", {
      key: "cursor",
      owned: 1,
      serverId: pub,
    });
    await ctx.db.insert("upgrades", {
      key: "grandma",
      owned: 2,
      serverId: alpha,
    });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const pubCount = await t.query(api.counter.get, {
    serverCode: "public",
    playerId: "x",
  });
  const alphaCount = await t.query(api.counter.get, {
    serverCode: "alpha",
    playerId: "x",
  });
  expect(pubCount?.count).toBe(1);
  expect(alphaCount?.count).toBe(24);
});

test("tickOnce independent mode ticks per scopePlayerId", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      serverId: indep,
      scopePlayerId: "alice",
    });
    await ctx.db.insert("counter", {
      count: 0,
      serverId: indep,
      scopePlayerId: "bob",
    });
    await ctx.db.insert("upgrades", {
      key: "cursor",
      owned: 5,
      serverId: indep,
      scopePlayerId: "alice",
    });
    await ctx.db.insert("upgrades", {
      key: "cursor",
      owned: 2,
      serverId: indep,
      scopePlayerId: "bob",
    });
  });
  await t.mutation(internal.tick.tickOnce, {});
  const aliceCounter = await t.query(api.counter.get, {
    serverCode: "indep",
    playerId: "alice",
  });
  const bobCounter = await t.query(api.counter.get, {
    serverCode: "indep",
    playerId: "bob",
  });
  expect(aliceCounter?.count).toBe(5);
  expect(bobCounter?.count).toBe(2);
});
