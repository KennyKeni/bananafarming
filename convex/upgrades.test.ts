import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { UPGRADES, costAt } from "./upgrades/config";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public", playerId: "p" };

test("list returns defaults for all configured upgrades when DB empty", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const result = await t.query(api.upgrades.list, SC);
  expect(Object.keys(result).sort()).toEqual(
    UPGRADES.map((u) => u.key).sort(),
  );
  for (const u of UPGRADES) {
    expect(result[u.key]).toEqual({ owned: 0, cost: u.baseCost });
  }
});

test("list reflects owned counts from DB and computes cost", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("upgrades", { key: "cursor", owned: 3, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 1, serverId });
  });
  const result = await t.query(api.upgrades.list, SC);
  expect(result.cursor).toEqual({ owned: 3, cost: costAt(10, 3) });
  expect(result.grandma).toEqual({ owned: 1, cost: costAt(100, 1) });
  expect(result.farm).toEqual({ owned: 0, cost: 1000 });
  expect(result.mine).toEqual({ owned: 0, cost: 10000 });
  expect(result.gstack).toEqual({ owned: 0, cost: 1000000000 });
});

test("list ignores DB rows whose key is not in config", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("upgrades", { key: "zzz", owned: 99, serverId });
  });
  const result = await t.query(api.upgrades.list, SC);
  expect(result).not.toHaveProperty("zzz");
  expect(Object.keys(result).sort()).toEqual(
    UPGRADES.map((u) => u.key).sort(),
  );
});

test("buy deducts cost from counter and creates upgrade row (first buy)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 50, serverId });
  });
  await t.mutation(api.upgrades.buy, { ...SC, key: "cursor" });
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(40);
  const list = await t.query(api.upgrades.list, SC);
  expect(list.cursor.owned).toBe(1);
  expect(list.cursor.cost).toBe(costAt(10, 1));
});

test("buy increments existing owned and uses scaled cost", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 50, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 1, serverId });
  });
  await t.mutation(api.upgrades.buy, { ...SC, key: "cursor" });
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(50 - 15);
  const list = await t.query(api.upgrades.list, SC);
  expect(list.cursor.owned).toBe(2);
});

test("buy rejects with insufficient_funds when count below cost", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5, serverId });
  });
  await expect(
    t.mutation(api.upgrades.buy, { ...SC, key: "cursor" }),
  ).rejects.toThrow();
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(5);
  const list = await t.query(api.upgrades.list, SC);
  expect(list.cursor.owned).toBe(0);
});

test("buy rejects when no counter doc exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await expect(
    t.mutation(api.upgrades.buy, { ...SC, key: "cursor" }),
  ).rejects.toThrow();
  const counter = await t.query(api.counter.get, SC);
  expect(counter).toBeNull();
});

test("buy on click upgrade uses 1.5x per-upgrade cost multiplier", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 100, serverId });
  });
  await t.mutation(api.upgrades.buy, { ...SC, key: "click" });
  let counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(95);
  await t.mutation(api.upgrades.buy, { ...SC, key: "click" });
  counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(95 - 7);
  const list = await t.query(api.upgrades.list, SC);
  expect(list.click.owned).toBe(2);
  expect(list.click.cost).toBe(11);
});

test("buy rejects with unknown_upgrade when key not in config", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 1_000_000, serverId });
  });
  await expect(
    t.mutation(api.upgrades.buy, { ...SC, key: "zzz" }),
  ).rejects.toThrow();
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(1_000_000);
});

test("upgrades are scoped per-server: alpha's rows don't appear in public", async () => {
  const t = convexTest(schema);
  await seedServer(t, { code: "public" });
  const alphaId = await seedServer(t, { code: "alpha" });
  await t.run(async (ctx) => {
    await ctx.db.insert("upgrades", {
      key: "cursor",
      owned: 10,
      serverId: alphaId,
    });
  });
  const pubList = await t.query(api.upgrades.list, {
    serverCode: "public",
    playerId: "p",
  });
  expect(pubList.cursor.owned).toBe(0);
});

test("buy click upgrade updates cachedClickPower on the counter", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 1000,
      cachedClickPower: 1,
      cachedCps: 0,
      serverId,
    });
  });
  await t.mutation(api.upgrades.buy, { ...SC, key: "click" });
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.cachedClickPower).toBe(2);
  expect(counter?.cachedCps).toBe(0);
});

test("buy cursor upgrade updates cachedCps on the counter", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 1_000_000,
      cachedClickPower: 1,
      cachedCps: 0,
      serverId,
    });
  });
  await t.mutation(api.upgrades.buy, { ...SC, key: "cursor" });
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.cachedCps).toBe(1);
  expect(counter?.cachedClickPower).toBe(1);
});

test("buy respects existing perk rolls when recomputing cache", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 1_000_000,
      cachedClickPower: 1,
      cachedCps: 0,
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "p",
      serverId,
    });
  });
  await t.mutation(api.upgrades.buy, { ...SC, key: "cursor" });
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.cachedCps).toBe(2);
});

test("independent-mode upgrades are scoped per-player", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 100,
      serverId: indep,
      scopePlayerId: "alice",
    });
  });
  await t.mutation(api.upgrades.buy, {
    serverCode: "indep",
    playerId: "alice",
    key: "cursor",
  });
  const aliceList = await t.query(api.upgrades.list, {
    serverCode: "indep",
    playerId: "alice",
  });
  const bobList = await t.query(api.upgrades.list, {
    serverCode: "indep",
    playerId: "bob",
  });
  expect(aliceList.cursor.owned).toBe(1);
  expect(bobList.cursor.owned).toBe(0);
});
