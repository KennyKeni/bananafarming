import { convexTest, type TestConvex } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { seedServer } from "./testing/seed";
import { lootboxCostAt } from "./perks/config";

const SC = { serverCode: "public", playerId: "p-1" };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

async function seed(
  t: TestConvex<typeof schema>,
  counter: { count: number; cachedCps?: number },
  owned: Record<string, number>,
) {
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      cachedClickPower: 1,
      cachedCps: 0,
      cachedCritChance: 0,
      cachedCritMultiplier: 1,
      tickedAt: Date.now(),
      serverId,
      ...counter,
    });
    for (const [key, n] of Object.entries(owned)) {
      await ctx.db.insert("upgrades", { key, owned: n, serverId });
    }
  });
}

test("increment settles income earned since the last write", async () => {
  const t = convexTest(schema);
  const start = Date.now();
  await seed(t, { count: 100, cachedCps: 2 }, { cursor: 2 });
  vi.advanceTimersByTime(5000);
  await t.mutation(api.counter.increment, SC);
  const counter = await t.query(api.counter.get, SC);
  // 2 completed ticks * 2 cps + 1 click; the odd second carries over
  expect(counter?.count).toBe(105);
  expect(counter?.tickedAt).toBe(start + 4000);
});

test("buy spends passive income, earned at the rate before the purchase", async () => {
  const t = convexTest(schema);
  await seed(t, { count: 0, cachedCps: 12 }, { grandma: 1 });
  vi.advanceTimersByTime(20_000);
  await t.mutation(api.upgrades.buy, { ...SC, key: "cursor" });
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(10 * 12 - 10);
  expect(counter?.cachedCps).toBe(13);
});

test("openLootbox spends passive income", async () => {
  const t = convexTest(schema);
  await seed(t, { count: 0, cachedCps: 1600 }, { mine: 1 });
  vi.advanceTimersByTime(2000);
  await t.mutation(api.perks.openLootbox, SC);
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(1600 - lootboxCostAt(0));
});

test("a perk reset does not reprice income already earned", async () => {
  const t = convexTest(schema);
  await seed(t, { count: 0, cachedCps: 10 }, { cursor: 1 });
  await t.run(async (ctx) => {
    const server = await ctx.db.query("servers").first();
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 10,
      rolledAt: 1,
      playerId: SC.playerId,
      serverId: server!._id,
    });
  });
  vi.advanceTimersByTime(4000);
  await t.mutation(api.perks.resetPerks, SC);
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(20);
  expect(counter?.cachedCps).toBe(1);
});

test("reset discards unsettled income", async () => {
  const t = convexTest(schema);
  await seed(t, { count: 5, cachedCps: 10 }, { cursor: 10 });
  vi.advanceTimersByTime(60_000);
  await t.mutation(internal.counter.reset, SC);
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(0);
  expect(counter?.tickedAt).toBe(Date.now());
});
