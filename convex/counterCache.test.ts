import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";
import { seedServer } from "./testing/seed";
import { computeCounterCache, recomputeAndPatchCache } from "./counterCache";
import { CRIT_CHANCE_BASE, CRIT_MULT_BASE } from "./perks/config";

test("computeCounterCache returns base crit chance and multiplier when no rolls", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  const values = await t.run(async (ctx) =>
    computeCounterCache(ctx, serverId, undefined),
  );
  expect(values.cachedCritChance).toBe(CRIT_CHANCE_BASE);
  expect(values.cachedCritMultiplier).toBe(CRIT_MULT_BASE);
});

test("computeCounterCache reflects crit rolls", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.01,
      rolledAt: 1,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.02,
      rolledAt: 2,
      playerId: "p2",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 3,
      rolledAt: 3,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: -1,
      rolledAt: 4,
      playerId: "p2",
      serverId,
    });
  });
  const values = await t.run(async (ctx) =>
    computeCounterCache(ctx, serverId, undefined),
  );
  expect(values.cachedCritChance).toBeCloseTo(CRIT_CHANCE_BASE + 0.03, 10);
  expect(values.cachedCritMultiplier).toBe(CRIT_MULT_BASE + 2);
});

test("recomputeAndPatchCache writes crit fields onto counter row", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 100, serverId });
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.04,
      rolledAt: 1,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 5,
      rolledAt: 2,
      playerId: "p1",
      serverId,
    });
  });
  await t.run(async (ctx) => {
    const counter = await ctx.db.query("counter").first();
    await recomputeAndPatchCache(ctx, counter!, serverId, undefined);
  });
  const row = await t.run(async (ctx) => ctx.db.query("counter").first());
  expect(row?.cachedCritChance).toBeCloseTo(CRIT_CHANCE_BASE + 0.04, 10);
  expect(row?.cachedCritMultiplier).toBe(CRIT_MULT_BASE + 5);
});

test("computeCounterCache crit fields scope per-player in independent mode", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.05,
      rolledAt: 1,
      playerId: "alice",
      serverId: indep,
      scopePlayerId: "alice",
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 2,
      rolledAt: 2,
      playerId: "alice",
      serverId: indep,
      scopePlayerId: "alice",
    });
  });
  const alice = await t.run(async (ctx) =>
    computeCounterCache(ctx, indep, "alice"),
  );
  const bob = await t.run(async (ctx) =>
    computeCounterCache(ctx, indep, "bob"),
  );
  expect(alice.cachedCritChance).toBeCloseTo(CRIT_CHANCE_BASE + 0.05, 10);
  expect(alice.cachedCritMultiplier).toBe(CRIT_MULT_BASE + 2);
  expect(bob.cachedCritChance).toBe(CRIT_CHANCE_BASE);
  expect(bob.cachedCritMultiplier).toBe(CRIT_MULT_BASE);
});
