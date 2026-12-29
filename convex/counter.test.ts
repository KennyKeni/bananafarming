import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public" };

beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.99);
});
afterEach(() => {
  vi.restoreAllMocks();
});

test("get returns null when no counter exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result).toBeNull();
});

test("get returns the counter document when one exists", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 42, serverId });
  });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(42);
});

test("increment creates counter with count 1 when none exists", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(1);
});

test("increment increases existing counter by base click (1) with no click upgrades", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 10, serverId });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(11);
});

test("increment called three times produces count 3", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t);
    await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
    vi.advanceTimersByTime(100);
    await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
    vi.advanceTimersByTime(100);
    await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
    const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
    expect(result?.count).toBe(3);
  } finally {
    vi.useRealTimers();
  }
});

test("increment adds click power when click upgrades are owned", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "click", owned: 3, serverId });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(4);
});

test("increment ignores passive upgrades for click power", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 5, serverId });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "test-player" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(1);
});

test("reset sets an existing counter to 0 and wipes upgrades", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 9999, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 5, serverId });
    await ctx.db.insert("upgrades", { key: "grandma", owned: 3, serverId });
  });
  await t.mutation(internal.counter.reset, { ...SC, playerId: "x" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(0);
  const rows = await t.run(async (ctx) =>
    ctx.db.query("upgrades").collect(),
  );
  expect(rows).toHaveLength(0);
});

test("reset is a no-op when counter does not exist", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(internal.counter.reset, { ...SC, playerId: "x" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result).toBeNull();
});

test("increment attributes clickBananas and clickCount to the profile", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "click", owned: 2, serverId });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p-1" });
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles.length).toBe(1);
  expect(profiles[0].playerId).toBe("p-1");
  expect(profiles[0].clickBananas).toBe(3);
  expect(profiles[0].clickCount).toBe(1);
});

test("increment self-heals by creating player + profile rows if missing", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(api.counter.increment, { ...SC, playerId: "brand-new" });
  const players = await t.run(async (ctx) =>
    ctx.db.query("players").collect(),
  );
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(players.length).toBe(1);
  expect(profiles.length).toBe(1);
  expect(profiles[0].playerId).toBe("brand-new");
  expect(profiles[0].clickBananas).toBe(1);
  expect(profiles[0].clickCount).toBe(1);
});

test("two increments for the same player accumulate correctly", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t);
    await t.mutation(api.counter.increment, { ...SC, playerId: "p-1" });
    vi.advanceTimersByTime(100);
    await t.mutation(api.counter.increment, { ...SC, playerId: "p-1" });
    const profiles = await t.run(async (ctx) =>
      ctx.db.query("playerServerProfiles").collect(),
    );
    expect(profiles.length).toBe(1);
    expect(profiles[0].clickBananas).toBe(2);
    expect(profiles[0].clickCount).toBe(2);
  } finally {
    vi.useRealTimers();
  }
});

test("increment counts every click, even rapid ones from the same player", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t);
    await t.mutation(api.counter.increment, { ...SC, playerId: "rapid" });
    vi.advanceTimersByTime(5);
    await t.mutation(api.counter.increment, { ...SC, playerId: "rapid" });
    vi.advanceTimersByTime(5);
    await t.mutation(api.counter.increment, { ...SC, playerId: "rapid" });
    const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
    expect(result?.count).toBe(3);
    const profiles = await t.run(async (ctx) =>
      ctx.db.query("playerServerProfiles").collect(),
    );
    expect(profiles[0].clickCount).toBe(3);
    expect(profiles[0].clickBananas).toBe(3);
  } finally {
    vi.useRealTimers();
  }
});

test("increment accepts a batched count and adds clickPower * count", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "click", owned: 2, serverId });
  });
  await t.mutation(api.counter.increment, {
    ...SC,
    playerId: "batch-1",
    count: 5,
  });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  // clickPower = 1 + 2 = 3; gain = 3 * 5 = 15
  expect(result?.count).toBe(15);
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles[0].clickBananas).toBe(15);
  expect(profiles[0].clickCount).toBe(5);
});

test("increment defaults count to 1 when omitted", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "single" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(1);
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles[0].clickCount).toBe(1);
});

test("increment rejects count below 1 or above 50", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await expect(
    t.mutation(api.counter.increment, { ...SC, playerId: "p", count: 0 }),
  ).rejects.toThrow();
  await expect(
    t.mutation(api.counter.increment, { ...SC, playerId: "p", count: 51 }),
  ).rejects.toThrow();
});

test("increment applies a click-target perkRoll multiplier to the gain", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("perkRolls", {
      target: "click",
      multiplier: 2,
      rolledAt: 1,
      playerId: "rolled",
      serverId,
    });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p-perk" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(2);
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles[0].clickBananas).toBe(2);
});

test("increment applies a sub-1 multiplier (unlucky roll)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("upgrades", { key: "click", owned: 3, serverId });
    await ctx.db.insert("perkRolls", {
      target: "click",
      multiplier: 0.5,
      rolledAt: 1,
      playerId: "rolled",
      serverId,
    });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p-unlucky" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(2);
});

test("increment stacks multiple click rolls multiplicatively", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 0, serverId });
    await ctx.db.insert("perkRolls", {
      target: "click",
      multiplier: 2,
      rolledAt: 1,
      playerId: "a",
      serverId,
    });
    await ctx.db.insert("perkRolls", {
      target: "click",
      multiplier: 3,
      rolledAt: 2,
      playerId: "b",
      serverId,
    });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p-stack" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
  expect(result?.count).toBe(6);
});

test("reset does NOT touch player profiles", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 500, serverId });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId,
      name: "TestPlayer01",
      clickBananas: 42,
      clickCount: 7,
      joinedAt: 1,
    });
  });
  await t.mutation(internal.counter.reset, { ...SC, playerId: "x" });
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles.length).toBe(1);
  expect(profiles[0].clickBananas).toBe(42);
  expect(profiles[0].clickCount).toBe(7);
});

test("counter is scoped per-server: two servers maintain separate counts", async () => {
  const t = convexTest(schema);
  await seedServer(t, { code: "public" });
  await seedServer(t, { code: "alpha" });
  await t.mutation(api.counter.increment, {
    serverCode: "public",
    playerId: "p-1",
  });
  const pub = await t.query(api.counter.get, {
    serverCode: "public",
    playerId: "p-1",
  });
  const alpha = await t.query(api.counter.get, {
    serverCode: "alpha",
    playerId: "p-1",
  });
  expect(pub?.count).toBe(1);
  expect(alpha).toBeNull();
});

test("independent-mode server scopes counter per-player", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t, { code: "indep", mode: "independent" });
    await t.mutation(api.counter.increment, {
      serverCode: "indep",
      playerId: "alice",
    });
    vi.advanceTimersByTime(100);
    await t.mutation(api.counter.increment, {
      serverCode: "indep",
      playerId: "alice",
    });
    vi.advanceTimersByTime(100);
    await t.mutation(api.counter.increment, {
      serverCode: "indep",
      playerId: "bob",
    });
    const aliceView = await t.query(api.counter.get, {
      serverCode: "indep",
      playerId: "alice",
    });
    const bobView = await t.query(api.counter.get, {
      serverCode: "indep",
      playerId: "bob",
    });
    expect(aliceView?.count).toBe(2);
    expect(bobView?.count).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});

test("increment uses cachedClickPower without re-reading upgrades", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 7,
      cachedCps: 0,
      serverId,
    });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p" });
  const result = await t.query(api.counter.get, { ...SC, playerId: "p" });
  expect(result?.count).toBe(7);
  const profiles = await t.run(async (ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles[0].clickBananas).toBe(7);
});

test("increment populates cache on legacy counter missing cache fields", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", { count: 10, serverId });
    await ctx.db.insert("upgrades", { key: "click", owned: 3, serverId });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p" });
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.count).toBe(14);
  expect(counter?.cachedClickPower).toBe(4);
  expect(counter?.cachedCps).toBe(0);
});

test("increment seeds cache on counter creation from upgrades + perks", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("upgrades", { key: "click", owned: 2, serverId });
    await ctx.db.insert("upgrades", { key: "cursor", owned: 3, serverId });
    await ctx.db.insert("perkRolls", {
      target: "click",
      multiplier: 2,
      rolledAt: 1,
      playerId: "a",
      serverId,
    });
  });
  await t.mutation(api.counter.increment, { ...SC, playerId: "p" });
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.cachedClickPower).toBe(6);
  expect(counter?.cachedCps).toBe(3);
  expect(counter?.count).toBe(6);
});

test("reset restores cache to defaults (clickPower 1, cps 0)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 500,
      cachedClickPower: 99,
      cachedCps: 42,
      serverId,
    });
  });
  await t.mutation(internal.counter.reset, { ...SC, playerId: "x" });
  const counter = await t.run(async (ctx) =>
    ctx.db.query("counter").first(),
  );
  expect(counter?.count).toBe(0);
  expect(counter?.cachedClickPower).toBe(1);
  expect(counter?.cachedCps).toBe(0);
});

test("increment does not touch lastSeenAt on the profile", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await t.mutation(api.counter.increment, { ...SC, playerId: "p-seen" });
  const profile = await t.run(async (ctx) =>
    ctx.db
      .query("playerServerProfiles")
      .withIndex("by_player_and_server", (q) => q.eq("playerId", "p-seen"))
      .first(),
  );
  expect(profile?.lastSeenAt).toBeUndefined();
});

test("increment on unknown server throws unknown_server", async () => {
  const t = convexTest(schema);
  await expect(
    t.mutation(api.counter.increment, {
      serverCode: "missing",
      playerId: "x",
    }),
  ).rejects.toThrow();
});

test("increment returns { added, crits, critGain } with no crits when chance is 0", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 3,
      cachedCps: 0,
      cachedCritChance: 0,
      cachedCritMultiplier: 5,
      serverId,
    });
  });
  const result = await t.mutation(api.counter.increment, {
    ...SC,
    playerId: "p",
    count: 4,
  });
  expect(result).toEqual({ added: 12, crits: 0, critGain: 15 });
});

test("increment returns all-crits when chance is 1 and applies critGain", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 2,
      cachedCps: 0,
      cachedCritChance: 1,
      cachedCritMultiplier: 4,
      serverId,
    });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  let result;
  try {
    result = await t.mutation(api.counter.increment, {
      ...SC,
      playerId: "p",
      count: 3,
    });
  } finally {
    vi.restoreAllMocks();
  }
  expect(result).toEqual({ added: 3 * 2 * 4, crits: 3, critGain: 8 });
  const counter = await t.query(api.counter.get, { ...SC, playerId: "p" });
  expect(counter?.count).toBe(24);
});

test("increment whiffs when crit fires but multiplier is 0 (pays 0 per crit)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 2,
      cachedCps: 0,
      cachedCritChance: 1,
      cachedCritMultiplier: 0,
      serverId,
    });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  let result;
  try {
    result = await t.mutation(api.counter.increment, {
      ...SC,
      playerId: "p",
      count: 5,
    });
  } finally {
    vi.restoreAllMocks();
  }
  expect(result).toEqual({ added: 0, crits: 5, critGain: 0 });
  const counter = await t.query(api.counter.get, { ...SC, playerId: "p" });
  expect(counter?.count).toBe(0);
});

test("increment rolls crit per click (mixed hit/miss)", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("counter", {
      count: 0,
      cachedClickPower: 1,
      cachedCps: 0,
      cachedCritChance: 0.5,
      cachedCritMultiplier: 10,
      serverId,
    });
  });
  const spy = vi.spyOn(Math, "random");
  spy
    .mockReturnValueOnce(0.1)
    .mockReturnValueOnce(0.9)
    .mockReturnValueOnce(0.1)
    .mockReturnValueOnce(0.9);
  let result;
  try {
    result = await t.mutation(api.counter.increment, {
      ...SC,
      playerId: "p",
      count: 4,
    });
  } finally {
    vi.restoreAllMocks();
  }
  expect(result).toEqual({ added: 1 * 10 + 1 + 1 * 10 + 1, crits: 2, critGain: 10 });
});
