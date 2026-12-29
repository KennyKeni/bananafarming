import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import {
  CRITBOX_COST,
  CRIT_CHANCE_BASE,
  CRIT_CHANCE_DELTA,
  CRIT_MULT_BASE,
  CRIT_MULT_DELTA,
  LOOTBOX_COST,
  TARGETS,
} from "./perks/config";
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

test("resetPerks on a communal server deletes only the caller's rolls on that server", async () => {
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

  const result = await t.mutation(api.perks.resetPerks, {
    ...SC,
    playerId: "p1",
  });
  expect(result.cleared).toBe(1);

  const remaining = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(remaining).toHaveLength(2);
  expect(remaining.map((r) => r.target).sort()).toEqual(["farm", "grandma"]);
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
      cachedCritChance: 0,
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

test("critboxCost starts at CRITBOX_COST and scales 1.1x per open", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 10_000, serverId });
  });
  const a = await t.query(api.perks.critboxCost, SC);
  expect(a.cost).toBe(CRITBOX_COST);
  vi.spyOn(Math, "random").mockReturnValue(0.9);
  try {
    await t.mutation(api.perks.openCritbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  const b = await t.query(api.perks.critboxCost, SC);
  expect(b.cost).toBe(Math.round(CRITBOX_COST * 1.1));
});

test("critChance and critMultiplier queries return base values with no rolls", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const chance = await t.query(api.perks.critChance, SC);
  const mult = await t.query(api.perks.critMultiplier, SC);
  expect(chance).toBe(CRIT_CHANCE_BASE);
  expect(mult).toBe(CRIT_MULT_BASE);
});

test("openCritbox inserts two perkRolls (crit + critmult), deducts cost, returns the roll", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 1000, serverId });
  });
  vi.spyOn(Math, "random").mockReturnValue(0.9);
  let result;
  try {
    result = await t.mutation(api.perks.openCritbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  expect(result.chance).toBe(CRIT_CHANCE_DELTA);
  expect(result.mult).toBe(CRIT_MULT_DELTA);

  const rows = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  const critRows = rows.filter((r) => r.target === "crit");
  const multRows = rows.filter((r) => r.target === "critmult");
  expect(critRows).toHaveLength(1);
  expect(multRows).toHaveLength(1);
  expect(critRows[0].multiplier).toBe(CRIT_CHANCE_DELTA);
  expect(multRows[0].multiplier).toBe(CRIT_MULT_DELTA);

  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(1000 - CRITBOX_COST);
});

test("openCritbox recomputes cachedCritChance and cachedCritMultiplier", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 1000,
      cachedClickPower: 1,
      cachedCps: 0,
      cachedCritChance: 0,
      cachedCritMultiplier: 0,
      serverId,
    });
  });
  vi.spyOn(Math, "random").mockReturnValue(0.9);
  try {
    await t.mutation(api.perks.openCritbox, SC);
  } finally {
    vi.restoreAllMocks();
  }
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.cachedCritChance).toBeCloseTo(
    CRIT_CHANCE_BASE + CRIT_CHANCE_DELTA,
    10,
  );
  expect(counter?.cachedCritMultiplier).toBe(CRIT_MULT_BASE + CRIT_MULT_DELTA);
});

test("openCritbox rejects insufficient_funds without mutating state", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 50, serverId });
  });
  await expect(t.mutation(api.perks.openCritbox, SC)).rejects.toThrow();
  const counter = await t.query(api.counter.get, SC);
  expect(counter?.count).toBe(50);
  const rows = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(rows).toHaveLength(0);
});

test("resetCrits clears crit + critmult rows and recomputes cache", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 1,
      cachedCps: 0,
      cachedCritChance: 0.05,
      cachedCritMultiplier: 3,
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.05,
      rolledAt: 1,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 3,
      rolledAt: 2,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 3,
      playerId: "p1",
      serverId,
    });
  });
  const result = await t.mutation(api.perks.resetCrits, SC);
  expect(result.cleared).toBe(2);

  const remaining = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(remaining).toHaveLength(1);
  expect(remaining[0].target).toBe("cursor");

  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.cachedCritChance).toBe(CRIT_CHANCE_BASE);
  expect(counter?.cachedCritMultiplier).toBe(CRIT_MULT_BASE);
});

test("resetCrits on communal clears only the caller's crit rolls", async () => {
  const t = convexTest(schema);
  const pub = await seedServer(t, { code: "public" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.01,
      rolledAt: 1,
      playerId: "p1",
      serverId: pub,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 1,
      rolledAt: 2,
      playerId: "p1",
      serverId: pub,
    });
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.02,
      rolledAt: 3,
      playerId: "p2",
      serverId: pub,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: -1,
      rolledAt: 4,
      playerId: "p2",
      serverId: pub,
    });
  });
  const result = await t.mutation(api.perks.resetCrits, {
    ...SC,
    playerId: "p1",
  });
  expect(result.cleared).toBe(2);
});

test("resetCrits in independent mode clears only caller's scope", async () => {
  const t = convexTest(schema);
  const indep = await seedServer(t, { code: "indep", mode: "independent" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.01,
      rolledAt: 1,
      playerId: "alice",
      serverId: indep,
      scopePlayerId: "alice",
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 2,
      rolledAt: 2,
      playerId: "bob",
      serverId: indep,
      scopePlayerId: "bob",
    });
  });
  const result = await t.mutation(api.perks.resetCrits, {
    serverCode: "indep",
    playerId: "alice",
  });
  expect(result.cleared).toBe(1);
  const remaining = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(remaining).toHaveLength(1);
  expect(remaining[0].scopePlayerId).toBe("bob");
});

test("resetPerks leaves crit and critmult rolls intact", async () => {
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
      target: "crit",
      multiplier: 0.03,
      rolledAt: 2,
      playerId: "p1",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 4,
      rolledAt: 3,
      playerId: "p1",
      serverId,
    });
  });
  const result = await t.mutation(api.perks.resetPerks, SC);
  expect(result.cleared).toBe(1);
  const remaining = await t.run(async (ctx) =>
    ctx.db.query("perkRolls").collect(),
  );
  expect(remaining.map((r) => r.target).sort()).toEqual(["crit", "critmult"]);
});

test("critboxCost is player-scoped in communal mode (doesn't count other players' crit rolls)", async () => {
  const t = convexTest(schema);
  const pub = await seedServer(t, { code: "public" });
  await t.run(async (ctx) => {
    await ctx.db.insert("perkRolls", {
      target: "crit",
      multiplier: 0.01,
      rolledAt: 1,
      playerId: "p2",
      serverId: pub,
    });
    await ctx.db.insert("perkRolls", {
      target: "critmult",
      multiplier: 1,
      rolledAt: 2,
      playerId: "p2",
      serverId: pub,
    });
  });
  const result = await t.query(api.perks.critboxCost, SC);
  expect(result.cost).toBe(CRITBOX_COST);
});

test("critboxCost ignores non-crit rolls", async () => {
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
  });
  const result = await t.query(api.perks.critboxCost, SC);
  expect(result.cost).toBe(CRITBOX_COST);
});

test("openLootbox applies pity bias after many opens (forces positive mul)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 1e9, serverId });
    // 15 prior opens → pity at the 0.4 cap
    for (let i = 0; i < 15; i++) {
      await ctx.db.insert("perkRolls", {
        target: "cursor",
        multiplier: 2,
        rolledAt: i,
        playerId: "p1",
        serverId,
      });
    }
  });
  // Math.random sequence: rngTarget=0.3, rngMul=0 (would normally pick 0.25),
  //                      rngPity=0 (pity fires at cap 0.4).
  const spy = vi
    .spyOn(Math, "random")
    .mockReturnValueOnce(0.3)
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0);
  try {
    const rolled = await t.mutation(api.perks.openLootbox, SC);
    expect(rolled.multiplier).toBeGreaterThan(1);
  } finally {
    spy.mockRestore();
  }
});

test("openLootbox with 0 prior opens has no pity (allows nerfs)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 1e9, serverId });
  });
  // rngTarget=0.3, rngMul=0, rngPity=0 → pity is 0, so rngPity<pity is false,
  // full table is used, rngMul=0 picks 0.25
  const spy = vi
    .spyOn(Math, "random")
    .mockReturnValueOnce(0.3)
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0);
  try {
    const rolled = await t.mutation(api.perks.openLootbox, SC);
    expect(rolled.multiplier).toBe(0.25);
  } finally {
    spy.mockRestore();
  }
});

test("openCritbox applies pity bias after many opens (forces positive outcomes)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 1e9, serverId });
    // 15 crit opens prior → pity at cap
    for (let i = 0; i < 15; i++) {
      await ctx.db.insert("perkRolls", {
        target: "crit",
        multiplier: 0.01,
        rolledAt: i,
        playerId: "p1",
        serverId,
      });
    }
  });
  // rngChance=0, rngMult=0 would normally yield both negative. Pity fires
  // when rngPity < pity, so pass rngPity=0 (pity >= ~0.4).
  const spy = vi
    .spyOn(Math, "random")
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0);
  try {
    const rolled = await t.mutation(api.perks.openCritbox, SC);
    expect(rolled.chance).toBe(CRIT_CHANCE_DELTA);
    expect(rolled.mult).toBe(CRIT_MULT_DELTA);
  } finally {
    spy.mockRestore();
  }
});

test("recentRolls never exposes player ids", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run((ctx) =>
    ctx.db.insert("perkRolls", {
      target: "cursor",
      multiplier: 2,
      rolledAt: 1,
      playerId: "someone-else",
      serverId,
    }),
  );
  const rolls = await t.query(api.perks.recentRolls, SC);
  expect(rolls).toHaveLength(1);
  expect(JSON.stringify(rolls)).not.toContain("someone-else");
});
