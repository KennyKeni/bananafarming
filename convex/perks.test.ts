import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { LOOTBOX_COST, TARGETS } from "./perks/config";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public", playerId: "p1" };

test("multipliers returns 1 for all targets when no rolls exist", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const result = await t.query(api.perks.multipliers, SC);
  for (const target of TARGETS) {
    expect(result[target]).toBe(1);
  }
});

test("multipliers reflects rolls stored in perkRolls", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 5,
      rolledAt: 2,
      playerId: "p2",
      serverId,
    });
  });
  const result = await t.query(api.perks.multipliers, SC);
  expect(result.cursor).toBe(10);
  expect(result.grandma).toBe(1);
});

test("recentRolls returns rolls newest-first", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "grandma",
      multiplier: 0.5,
      rolledAt: 2,
      playerId: "p2",
      serverId,
    });
  });
  const rolls = await t.query(api.perks.recentRolls, { ...SC, limit: 10 });
  expect(rolls[0].rolledAt).toBe(2);
  expect(rolls[0].target).toBe("grandma");
  expect(rolls[1].target).toBe("cursor");
});

test("openLootbox cost doubles per open for the same player", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, SC);
    await t.mutation(api.perks.openLootbox, SC);
    await t.mutation(api.perks.openLootbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.query(api.counter.get, SC);
  // 500 + 1000 + 2000 = 3500
  expect(counter?.count).toBe(5000 - 3500);
});

test("resetPerks restores lootbox cost to base", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, SC);
    await t.mutation(api.perks.openLootbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  const beforeReset = await t.query(api.perks.lootboxCost, SC);
  expect(beforeReset.cost).toBe(LOOTBOX_COST * 4);
  await t.mutation(api.perks.resetPerks, SC);
  const afterReset = await t.query(api.perks.lootboxCost, SC);
  expect(afterReset.cost).toBe(LOOTBOX_COST);
});

test("openLootbox inserts one perkRolls row per open", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, SC);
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
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    const result = await t.mutation(api.perks.openLootbox, SC);
    expect(TARGETS).toContain(result.target);
    expect(result.multiplier).toBeGreaterThan(0);
  } finally {
    vi.restoreAllMocks();
  }
});

test("openLootbox rejects insufficient_funds when broke", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 100, serverId });
  });
  await expect(t.mutation(api.perks.openLootbox, SC)).rejects.toThrow();
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(100);
  const rows = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(rows).toHaveLength(0);
});

test("openLootbox rejects when counter does not exist", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await expect(t.mutation(api.perks.openLootbox, SC)).rejects.toThrow();
});

test("lootboxCost starts at base and doubles per open", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  const a = await t.query(api.perks.lootboxCost, SC);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 5000, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  const b = await t.query(api.perks.lootboxCost, SC);
  expect(a.cost).toBe(LOOTBOX_COST);
  expect(b.cost).toBe(LOOTBOX_COST * 2);
});

test("perkRolls are scoped per-server", async () => {
  const t = convexTest(schema);
  await seedServer(t, { code: "public" });
  const alpha = await seedServer(t, { code: "alpha" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 4,
      rolledAt: 1,
      playerId: "p",
      serverId: alpha,
    });
  });
  const pubResult = await t.query(api.perks.multipliers, {
    serverCode: "public",
    playerId: "p",
  });
  expect(pubResult.cursor).toBe(1);
});

test("resetPerks on a communal server deletes every player's rolls on that server", async () => {
  const t = convexTest(schema);
  const pub = await seedServer(t, { code: "public" });
  const alpha = await seedServer(t, { code: "alpha" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "p1",
      serverId: pub,
    });
    await ctx.db.insert("perkRolls", {
      target: "grandma",
      multiplier: 3,
      rolledAt: 2,
      playerId: "p2",
      serverId: pub,
    });
    await ctx.db.insert("perkRolls", {
      target: "farm",
      multiplier: 4,
      rolledAt: 3,
      playerId: "p1",
      serverId: alpha,
    });
  });

  const result = await t.mutation(api.perks.resetPerks, SC);
  expect(result.cleared).toBe(2);

  const remaining = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(remaining).toHaveLength(1);
  expect(remaining[0].serverId).toBe(alpha);
});

test("resetPerks in independent mode deletes only the caller's rolls", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 4,
      rolledAt: 1,
      playerId: "alice",
      serverId: indep,
      scopePlayerId: "alice",
    });
    await ctx.db.insert("perkRolls", {
      target: "grandma",
      multiplier: 2,
      rolledAt: 2,
      playerId: "bob",
      serverId: indep,
      scopePlayerId: "bob",
    });
  });

  const result = await t.mutation(api.perks.resetPerks, {
    serverCode: "indep",
    playerId: "alice",
  });
  expect(result.cleared).toBe(1);

  const remaining = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(remaining).toHaveLength(1);
  expect(remaining[0].playerId).toBe("bob");
});

test("resetPerks returns cleared: 0 when the player has no rolls", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const result = await t.mutation(api.perks.resetPerks, SC);
  expect(result.cleared).toBe(0);
});

test("openLootbox recomputes counter cache after adding a roll", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 5000,
      cachedClickPower: 1,
      cachedCps: 10,
      serverId,
    });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 10, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    await t.mutation(api.perks.openLootbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  // cursor:10 × cps:1 × perk:0.25 = 2.5
  expect(counter?.cachedCps).toBe(2.5);
});

test("resetPerks restores counter cache to upgrade-only values", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 1,
      cachedCps: 40,
      serverId,
    });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 10, serverId });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 4,
      rolledAt: 1,
      playerId: "p1",
      serverId,
    });
  });
  await t.mutation(api.perks.resetPerks, SC);
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  // perk removed → cursor:10 × cps:1 = 10
  expect(counter?.cachedCps).toBe(10);
});

test("independent-mode openLootbox multiplies subsequent clicks for that player", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 1000,
      cachedClickPower: 1,
      cachedCps: 0,
      serverId: indep,
      scopePlayerId: "alice",
    });
  });
  vi.spyOn(Math, "random")
    .mockReturnValueOnce(0.99)
    .mockReturnValueOnce(0.99);
  let rolled;
  try {
    rolled = await t.mutation(api.perks.openLootbox, {
      serverCode: "indep",
      playerId: "alice",
    });
  } finally {
    vi.restoreAllMocks();
  }
  expect(rolled).toEqual({ target: "click", multiplier: 4 });
  const before = await t.query(api.counter.get, {
    serverCode: "indep",
    playerId: "alice",
  });
  await t.mutation(api.counter.increment, {
    serverCode: "indep",
    playerId: "alice",
  });
  const after = await t.query(api.counter.get, {
    serverCode: "indep",
    playerId: "alice",
  });
  expect(after!.count - before!.count).toBe(4);
});

test("independent-mode perks do not bleed across player scopes", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 1000,
      cachedClickPower: 1,
      cachedCps: 0,
      serverId: indep,
      scopePlayerId: "alice",
    });
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 1,
      cachedCps: 0,
      serverId: indep,
      scopePlayerId: "bob",
    });
  });
  vi.spyOn(Math, "random")
    .mockReturnValueOnce(0.99)
    .mockReturnValueOnce(0.99);
  try {
    await t.mutation(api.perks.openLootbox, {
      serverCode: "indep",
      playerId: "alice",
    });
  } finally {
    vi.restoreAllMocks();
  }
  const bobBefore = await t.query(api.counter.get, {
    serverCode: "indep",
    playerId: "bob",
  });
  await t.mutation(api.counter.increment, {
    serverCode: "indep",
    playerId: "bob",
  });
  const bobAfter = await t.query(api.counter.get, {
    serverCode: "indep",
    playerId: "bob",
  });
  expect(bobAfter!.count - bobBefore!.count).toBe(1);
  const bobMul = await t.query(api.perks.multipliers, {
    serverCode: "indep",
    playerId: "bob",
  });
  expect(bobMul.click).toBe(1);
});

test("independent-mode rolls are scoped per-player", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 4,
      rolledAt: 1,
      playerId: "alice",
      serverId: indep,
      scopePlayerId: "alice",
    });
  });
  const aliceResult = await t.query(api.perks.multipliers, {
    serverCode: "indep",
    playerId: "alice",
  });
  const bobResult = await t.query(api.perks.multipliers, {
    serverCode: "indep",
    playerId: "bob",
  });
  expect(aliceResult.cursor).toBe(4);
  expect(bobResult.cursor).toBe(1);
});
