import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { LOOTBOX_COST, TARGETS } from "./perks/config";

test("multipliers returns 1 for all targets when no rolls exist", async () => {
  const t = convexTest(schema);
  const result = await t.query(api.perks.multipliers);
  for (const target of TARGETS) {
    expect(result[target]).toBe(1);
  }
});

test("multipliers reflects rolls stored in perkRolls", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "p1",
    });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 5,
      rolledAt: 2,
      playerId: "p2",
    });
  });
  const result = await t.query(api.perks.multipliers);
  expect(result.cursor).toBe(10);
  expect(result.grandma).toBe(1);
});

test("recentRolls returns rolls newest-first", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "p1",
    });
    await ctx.db.insert("perkRolls", {
      target: "grandma",
      multiplier: 0.5,
      rolledAt: 2,
      playerId: "p2",
    });
  });
  const rolls = await t.query(api.perks.recentRolls, { limit: 10 });
  expect(rolls[0].rolledAt).toBe(2);
  expect(rolls[0].target).toBe("grandma");
  expect(rolls[1].target).toBe("cursor");
});

test("openLootbox deducts flat LOOTBOX_COST (no scaling)", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.query(api.counter.get);
  expect(counter?.count).toBe(5000 - LOOTBOX_COST * 3);
});

test("openLootbox inserts one perkRolls row per open", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const rows = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].playerId).toBe("p1");
});

test("openLootbox returns the rolled target and multiplier", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    const result = await t.mutation(api.perks.openLootbox, { playerId: "p1" });
    expect(TARGETS).toContain(result.target);
    expect(result.multiplier).toBeGreaterThan(0);
  } finally {
    vi.restoreAllMocks();
  }
});

test("openLootbox rejects insufficient_funds when broke", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 100 });
  });
  await expect(
    t.mutation(api.perks.openLootbox, { playerId: "p1" }),
  ).rejects.toThrow();
  const counter = await t.query(api.counter.get);
  expect(counter?.count).toBe(100);
  const rows = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(rows).toHaveLength(0);
});

test("openLootbox rejects when counter does not exist", async () => {
  const t = convexTest(schema);
  await expect(
    t.mutation(api.perks.openLootbox, { playerId: "p1" }),
  ).rejects.toThrow();
});

test("lootboxCost returns flat cost always", async () => {
  const t = convexTest(schema);
  const a = await t.query(api.perks.lootboxCost);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const b = await t.query(api.perks.lootboxCost);
  expect(a.cost).toBe(LOOTBOX_COST);
  expect(b.cost).toBe(LOOTBOX_COST);
});
