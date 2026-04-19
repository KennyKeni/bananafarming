import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { expect, test } from "vitest";
import schema from "./schema";
import { internal } from "./_generated/api";
import { seedServer } from "./testing/seed";

test("renameProfile updates the matching profile's name", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId,
      name: "RowdyHedgehog72",
      nameClaimedAt: 1000,
      clickBananas: 42,
      clickCount: 10,
      joinedAt: 1,
    });
  });
  const result = await t.mutation(internal.admin.renameProfile, {
    serverCode: "public",
    currentName: "RowdyHedgehog72",
    newName: "Cyro",
  });
  expect(result.playerId).toBe("p-1");
  expect(result.oldName).toBe("RowdyHedgehog72");
  expect(result.newName).toBe("Cyro");
  const profile = await t.run(async (ctx) =>
    ctx.db
      .query("playerServerProfiles")
      .withIndex("by_server_and_player", (q) =>
        q.eq("serverId", serverId).eq("playerId", "p-1"),
      )
      .first(),
  );
  expect(profile?.name).toBe("Cyro");
  expect(profile?.clickBananas).toBe(42);
});

test("renameProfile throws when the server code is unknown", async () => {
  const t = convexTest(schema);
  await expect(
    t.mutation(internal.admin.renameProfile, {
      serverCode: "nope",
      currentName: "A",
      newName: "B",
    }),
  ).rejects.toThrow(ConvexError);
});

test("renameProfile throws when no profile matches on that server", async () => {
  const t = convexTest(schema);
  await seedServer(t);
  await expect(
    t.mutation(internal.admin.renameProfile, {
      serverCode: "public",
      currentName: "Missing",
      newName: "Cyro",
    }),
  ).rejects.toThrow(ConvexError);
});

test("renameProfile throws when the new name already belongs to another profile", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId,
      name: "RowdyHedgehog72",
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-2",
      serverId,
      name: "Cyro",
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
  });
  await expect(
    t.mutation(internal.admin.renameProfile, {
      serverCode: "public",
      currentName: "RowdyHedgehog72",
      newName: "Cyro",
    }),
  ).rejects.toThrow(ConvexError);
});

test("renameProfile rejects blank new names", async () => {
  const t = convexTest(schema);
  const serverId = await seedServer(t);
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId,
      name: "RowdyHedgehog72",
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
  });
  await expect(
    t.mutation(internal.admin.renameProfile, {
      serverCode: "public",
      currentName: "RowdyHedgehog72",
      newName: "   ",
    }),
  ).rejects.toThrow(ConvexError);
});

test("renameProfile is scoped to the specified server", async () => {
  const t = convexTest(schema);
  const publicId = await seedServer(t, { code: "public" });
  const otherId = await seedServer(t, { code: "alpha" });
  await t.run(async (ctx) => {
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-1",
      serverId: publicId,
      name: "RowdyHedgehog72",
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
    await ctx.db.insert("playerServerProfiles", {
      playerId: "p-2",
      serverId: otherId,
      name: "RowdyHedgehog72",
      clickBananas: 0,
      clickCount: 0,
      joinedAt: 1,
    });
  });
  await t.mutation(internal.admin.renameProfile, {
    serverCode: "public",
    currentName: "RowdyHedgehog72",
    newName: "Cyro",
  });
  const other = await t.run(async (ctx) =>
    ctx.db
      .query("playerServerProfiles")
      .withIndex("by_server_and_player", (q) =>
        q.eq("serverId", otherId).eq("playerId", "p-2"),
      )
      .first(),
  );
  expect(other?.name).toBe("RowdyHedgehog72");
});
