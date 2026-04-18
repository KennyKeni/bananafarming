import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { PERKS } from "./perks/config";

test("list returns zero defaults for all configured perks when DB empty", async () => {
  const t = convexTest(schema);
  const result = await t.query(api.perks.list);
  expect(Object.keys(result).sort()).toEqual(PERKS.map((p) => p.key).sort());
  for (const p of PERKS) {
    expect(result[p.key]).toEqual({ owned: 0 });
  }
});

test("list reflects owned counts from DB", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("perks", { key: "cursor-2x", owned: 3 });
  });
  const result = await t.query(api.perks.list);
  expect(result["cursor-2x"]).toEqual({ owned: 3 });
  expect(result["grandma-2x"]).toEqual({ owned: 0 });
});

test("openLootbox deducts 1000 bananas when no lootboxes owned", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  // Force a known roll so the test is deterministic
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.query(api.counter.get);
  expect(counter?.count).toBe(4000);
});

test("openLootbox scales cost 10x per lootbox owned", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 20000 });
    await ctx.db.insert("upgrades", { key: "lootbox", owned: 1 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.query(api.counter.get);
  // second open costs 1000 * 10 = 10_000
  expect(counter?.count).toBe(10000);
});

test("openLootbox increments lootbox owned count", async () => {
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
  const row = await t.run(async (ctx) =>
    ctx.db
      .query("upgrades")
      .withIndex("by_key", (q) => q.eq("key", "lootbox"))
      .first(),
  );
  expect(row?.owned).toBe(1);
});

test("openLootbox increments the rolled perk's owned count", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  // random=0 lands on the first perk (cursor-2x)
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const perks = await t.query(api.perks.list);
  expect(perks["cursor-2x"].owned).toBe(1);
});

test("openLootbox returns the rolled perk payload", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    const result = await t.mutation(api.perks.openLootbox, { playerId: "p1" });
    expect(result.key).toBe("cursor-2x");
    expect(result.name).toBe("Cursor Boost");
    expect(result.emoji).toBe("👆");
    expect(result.target).toBe("cursor");
    expect(result.multiplier).toBe(2);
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
  const perks = await t.query(api.perks.list);
  for (const p of PERKS) {
    expect(perks[p.key].owned).toBe(0);
  }
});

test("openLootbox rejects when counter does not exist", async () => {
  const t = convexTest(schema);
  await expect(
    t.mutation(api.perks.openLootbox, { playerId: "p1" }),
  ).rejects.toThrow();
});

test("openLootbox can be called twice accumulating both cost and perks", async () => {
  const t = convexTest(schema);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 15000 });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
    await t.mutation(api.perks.openLootbox, { playerId: "p1" });
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.query(api.counter.get);
  // 15000 - 1000 - 10000 = 4000
  expect(counter?.count).toBe(4000);
  const perks = await t.query(api.perks.list);
  expect(perks["cursor-2x"].owned).toBe(2);
});
