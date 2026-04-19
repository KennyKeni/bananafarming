import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";

describe("servers.create", () => {
  test("creates a new server with minimal fields", async () => {
    const t = convexTest(schema);
    const result = await t.mutation(api.servers.create, {
      playerId: "p-1",
      code: "alpha",
      name: "Alpha Farm",
      mode: "communal",
      isPublic: true,
    });
    expect(result.code).toBe("alpha");
  });

  test("creates server + auto-joins the creator (profile exists)", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "p-1",
      code: "alpha",
      name: "Alpha",
      mode: "communal",
      isPublic: true,
    });
    const profile = await t.run(async (ctx) =>
      ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) => q.eq("playerId", "p-1"))
        .first(),
    );
    expect(profile).not.toBeNull();
  });

  test("rejects duplicate code", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "p-1",
      code: "alpha",
      name: "Alpha",
      mode: "communal",
      isPublic: true,
    });
    await expect(
      t.mutation(api.servers.create, {
        playerId: "p-2",
        code: "alpha",
        name: "AnotherAlpha",
        mode: "independent",
        isPublic: false,
      }),
    ).rejects.toThrow();
  });

  test("rejects invalid code format", async () => {
    const t = convexTest(schema);
    await expect(
      t.mutation(api.servers.create, {
        playerId: "p-1",
        code: "A!",
        name: "Bad",
        mode: "communal",
        isPublic: true,
      }),
    ).rejects.toThrow();
  });

  test("stores password hash and salt when password provided", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "p-1",
      code: "vault",
      name: "Vault",
      mode: "communal",
      isPublic: false,
      password: "s3cret",
    });
    const row = await t.run(async (ctx) =>
      ctx.db
        .query("servers")
        .withIndex("by_code", (q) => q.eq("code", "vault"))
        .first(),
    );
    expect(row?.passwordHash).toBeTypeOf("string");
    expect(row?.passwordSalt).toBeTypeOf("string");
    expect(row?.passwordHash).not.toBe("s3cret");
  });

  test("auto-generates a code when none provided", async () => {
    const t = convexTest(schema);
    const result = await t.mutation(api.servers.create, {
      playerId: "p-1",
      name: "Auto",
      mode: "communal",
      isPublic: true,
    });
    expect(result.code).toMatch(/^[a-z0-9-]{4,12}$/);
  });
});

describe("servers.join", () => {
  test("creates a profile when joining a passwordless server", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "creator",
      code: "open",
      name: "Open",
      mode: "communal",
      isPublic: true,
    });
    const result = await t.mutation(api.servers.join, {
      playerId: "joiner",
      code: "open",
    });
    expect(result.ok).toBe(true);
    const profile = await t.run(async (ctx) =>
      ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) => q.eq("playerId", "joiner"))
        .first(),
    );
    expect(profile).not.toBeNull();
  });

  test("rejects join with wrong password", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "creator",
      code: "vault",
      name: "Vault",
      mode: "communal",
      isPublic: false,
      password: "s3cret",
    });
    await expect(
      t.mutation(api.servers.join, {
        playerId: "p-2",
        code: "vault",
        password: "wrong",
      }),
    ).rejects.toThrow();
  });

  test("accepts join with correct password", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "creator",
      code: "vault",
      name: "Vault",
      mode: "communal",
      isPublic: false,
      password: "s3cret",
    });
    const result = await t.mutation(api.servers.join, {
      playerId: "p-2",
      code: "vault",
      password: "s3cret",
    });
    expect(result.ok).toBe(true);
  });

  test("rejects join with missing password for a protected server", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "creator",
      code: "vault",
      name: "Vault",
      mode: "communal",
      isPublic: false,
      password: "s3cret",
    });
    await expect(
      t.mutation(api.servers.join, { playerId: "p-2", code: "vault" }),
    ).rejects.toThrow();
  });

  test("rejects join for unknown server", async () => {
    const t = convexTest(schema);
    await expect(
      t.mutation(api.servers.join, { playerId: "p-1", code: "missing" }),
    ).rejects.toThrow();
  });

  test("join is idempotent for the same (player, server)", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "creator",
      code: "open",
      name: "Open",
      mode: "communal",
      isPublic: true,
    });
    await t.mutation(api.servers.join, { playerId: "p-2", code: "open" });
    await t.mutation(api.servers.join, { playerId: "p-2", code: "open" });
    const profiles = await t.run(async (ctx) =>
      ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) => q.eq("playerId", "p-2"))
        .collect(),
    );
    expect(profiles.length).toBe(1);
  });
});

describe("servers.getByCode", () => {
  test("returns server info (name, hasPassword, mode) without reading profiles", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "creator",
      code: "vault",
      name: "Vault",
      mode: "communal",
      isPublic: false,
      password: "s",
    });
    await t.mutation(api.servers.join, {
      playerId: "p-2",
      code: "vault",
      password: "s",
    });
    const result = await t.query(api.servers.getByCode, { code: "vault" });
    expect(result?.name).toBe("Vault");
    expect(result?.hasPassword).toBe(true);
    expect(result?.mode).toBe("communal");
    expect(result).not.toHaveProperty("memberCount");
  });

  test("returns null for unknown server", async () => {
    const t = convexTest(schema);
    const result = await t.query(api.servers.getByCode, { code: "missing" });
    expect(result).toBeNull();
  });
});

describe("servers.listPublic", () => {
  test("returns only public servers", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "c",
      code: "pub1",
      name: "P1",
      mode: "communal",
      isPublic: true,
    });
    await t.mutation(api.servers.create, {
      playerId: "c",
      code: "priv",
      name: "Priv",
      mode: "communal",
      isPublic: false,
    });
    const result = await t.query(api.servers.listPublic, {});
    const codes = result.map((s) => s.code);
    expect(codes).toContain("pub1");
    expect(codes).not.toContain("priv");
  });

  test("pins the 'public' server first when present", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "c",
      code: "zlast",
      name: "Z",
      mode: "communal",
      isPublic: true,
    });
    await t.mutation(api.servers.create, {
      playerId: "c",
      code: "public",
      name: "Public",
      mode: "communal",
      isPublic: true,
    });
    const result = await t.query(api.servers.listPublic, {});
    expect(result[0].code).toBe("public");
  });
});

describe("servers.myMemberships", () => {
  test("returns servers where player has a profile", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "p-1",
      code: "alpha",
      name: "A",
      mode: "communal",
      isPublic: true,
    });
    await t.mutation(api.servers.create, {
      playerId: "other",
      code: "beta",
      name: "B",
      mode: "communal",
      isPublic: true,
    });
    await t.mutation(api.servers.join, { playerId: "p-1", code: "beta" });
    const result = await t.query(api.servers.myMemberships, {
      playerId: "p-1",
    });
    const codes = result.map((s) => s.code).sort();
    expect(codes).toEqual(["alpha", "beta"]);
  });
});

describe("servers.leave", () => {
  test("deletes the profile", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "c",
      code: "exit",
      name: "Exit",
      mode: "communal",
      isPublic: true,
    });
    await t.mutation(api.servers.join, { playerId: "p-1", code: "exit" });
    await t.mutation(api.servers.leave, { playerId: "p-1", code: "exit" });
    const profile = await t.run(async (ctx) =>
      ctx.db
        .query("playerServerProfiles")
        .withIndex("by_player_and_server", (q) => q.eq("playerId", "p-1"))
        .first(),
    );
    expect(profile).toBeNull();
  });

  test("leaving an independent-mode server also removes that player's scoped state", async () => {
    const t = convexTest(schema);
    await t.mutation(api.servers.create, {
      playerId: "c",
      code: "indep",
      name: "I",
      mode: "independent",
      isPublic: true,
    });
    await t.mutation(api.servers.join, { playerId: "p-1", code: "indep" });
    const serverId = await t.run(async (ctx) =>
      ctx.db
        .query("servers")
        .withIndex("by_code", (q) => q.eq("code", "indep"))
        .first()
        .then((s) => s!._id),
    );
    await t.run(async (ctx) => {
      await ctx.db.insert("counter", {
        count: 50,
        serverId,
        scopePlayerId: "p-1",
      });
      await ctx.db.insert("upgrades", {
        key: "cursor",
        owned: 3,
        serverId,
        scopePlayerId: "p-1",
      });
      await ctx.db.insert("perkRolls", {
        target: "cursor",
        multiplier: 2,
        rolledAt: 1,
        playerId: "p-1",
        serverId,
        scopePlayerId: "p-1",
      });
    });
    await t.mutation(api.servers.leave, { playerId: "p-1", code: "indep" });
    const counters = await t.run(async (ctx) =>
      ctx.db
        .query("counter")
        .withIndex("by_server_and_scope", (q) =>
          q.eq("serverId", serverId).eq("scopePlayerId", "p-1"),
        )
        .collect(),
    );
    const upgrades = await t.run(async (ctx) =>
      ctx.db
        .query("upgrades")
        .withIndex("by_server_scope_and_key", (q) =>
          q.eq("serverId", serverId).eq("scopePlayerId", "p-1"),
        )
        .collect(),
    );
    const rolls = await t.run(async (ctx) =>
      ctx.db
        .query("perkRolls")
        .withIndex("by_server_and_scope", (q) =>
          q.eq("serverId", serverId).eq("scopePlayerId", "p-1"),
        )
        .collect(),
    );
    expect(counters).toHaveLength(0);
    expect(upgrades).toHaveLength(0);
    expect(rolls).toHaveLength(0);
  });
});
