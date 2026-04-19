import { convexTest, type TestConvex } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public", playerId: "x" };

async function runTick(t: TestConvex<typeof schema>) {
  vi.useFakeTimers();
  try {
    await t.mutation(internal.tick.tickOnce, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);
  } finally {
    vi.useRealTimers();
  }
}

test("tickOnce is a no-op when no counter doc exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await runTick(t);
  const counter = await t.query(api.counter.get, SC);
  expect(counter).toBeNull();
});

test("tickOnce does not change count when totalCps is 0", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 42, serverId });
  });
  await runTick(t);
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
  await runTick(t);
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
  await runTick(t);
  await runTick(t);
  await runTick(t);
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
  await runTick(t);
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
  await runTick(t);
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
  await runTick(t);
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
  await runTick(t);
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
  await runTick(t);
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
  await runTick(t);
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

test("tickOnce uses cachedCps without re-reading upgrades", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 1,
      cachedCps: 50,
      serverId,
    });
  });
  await runTick(t);
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(50);
});

test("tickOnce populates cache on legacy counter missing cache fields", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 5, serverId });
  });
  await runTick(t);
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.count).toBe(5);
  expect(counter?.cachedCps).toBe(5);
  expect(counter?.cachedClickPower).toBe(1);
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
  await runTick(t);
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

test("tickOnce schedules work rather than running it inline", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 1,
      cachedCps: 7,
      serverId,
    });
  });
  vi.useFakeTimers();
  try {
    await t.mutation(internal.tick.tickOnce, {});
    const before = await t.query(api.counter.get, SC);
    expect(before?.count).toBe(0);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const after = await t.query(api.counter.get, SC);
    expect(after?.count).toBe(7);
  } finally {
    vi.useRealTimers();
  }
});

test("tickScope applies cachedCps to a single scope", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 100,
      cachedClickPower: 1,
      cachedCps: 50,
      serverId,
    });
  });
  await t.mutation(internal.tick.tickScope, {
    serverId,
    scopePlayerId: undefined,
  });
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(150);
});
