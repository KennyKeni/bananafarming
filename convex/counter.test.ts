import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { seedServer } from "./testing/seed";

const SC = { serverCode: "public" };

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
  await t.mutation(api.counter.reset, { ...SC, playerId: "x" });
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
  await t.mutation(api.counter.reset, { ...SC, playerId: "x" });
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

test("increment silently drops a second click within 40ms from same player", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t);
    await t.mutation(api.counter.increment, { ...SC, playerId: "rapid" });
    vi.advanceTimersByTime(10);
    await t.mutation(api.counter.increment, { ...SC, playerId: "rapid" });
    const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
    expect(result?.count).toBe(1);
    const profiles = await t.run(async (ctx) =>
      ctx.db.query("playerServerProfiles").collect(),
    );
    expect(profiles[0].clickCount).toBe(1);
    expect(profiles[0].clickBananas).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});

test("increment accepts a second click after the throttle window elapses", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t);
    await t.mutation(api.counter.increment, { ...SC, playerId: "patient" });
    vi.advanceTimersByTime(100);
    await t.mutation(api.counter.increment, { ...SC, playerId: "patient" });
    const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
    expect(result?.count).toBe(2);
  } finally {
    vi.useRealTimers();
  }
});

test("rate limit is per-player: other players are not affected", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  try {
    const t = convexTest(schema);
    await seedServer(t);
    await t.mutation(api.counter.increment, { ...SC, playerId: "alice" });
    vi.advanceTimersByTime(5);
    await t.mutation(api.counter.increment, { ...SC, playerId: "bob" });
    const result = await t.query(api.counter.get, { ...SC, playerId: "x" });
    expect(result?.count).toBe(2);
  } finally {
    vi.useRealTimers();
  }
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
  await t.mutation(api.counter.reset, { ...SC, playerId: "x" });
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

test("increment on unknown server throws unknown_server", async () => {
  const t = convexTest(schema);
  await expect(
    t.mutation(api.counter.increment, {
      serverCode: "missing",
      playerId: "x",
    }),
  ).rejects.toThrow();
});
