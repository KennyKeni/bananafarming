import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { ADJECTIVES, ANIMALS } from "./players/names";

const owner = { serverCode: "locked", playerId: "owner" };
const outsider = { serverCode: "locked", playerId: "outsider" };

async function lockedFarm() {
  const t = convexTest(schema);
  await t.mutation(api.servers.create, {
    playerId: "owner",
    code: "locked",
    name: "Locked",
    mode: "communal",
    isPublic: true,
    password: "s3cret",
  });
  return t;
}

test("every write to a password farm is refused without joining", async () => {
  const t = await lockedFarm();
  const writes = [
    () => t.mutation(api.counter.increment, outsider),
    () => t.mutation(api.upgrades.buy, { ...outsider, key: "cursor" }),
    () => t.mutation(api.perks.openLootbox, outsider),
    () => t.mutation(api.perks.openCritbox, outsider),
    () => t.mutation(api.perks.resetPerks, outsider),
    () => t.mutation(api.perks.resetCrits, outsider),
    () => t.mutation(api.players.ensure, outsider),
    () => t.mutation(api.players.heartbeat, outsider),
    () =>
      t.mutation(api.players.claim, {
        ...outsider,
        name: `${ADJECTIVES[0]}${ANIMALS[0]}11`,
      }),
  ];
  for (const write of writes) {
    await expect(write()).rejects.toThrow("password_required");
  }
  const profiles = await t.run((ctx) =>
    ctx.db.query("playerServerProfiles").collect(),
  );
  expect(profiles.map((p) => p.playerId)).toEqual(["owner"]);
});

test("the creator and players who joined with the password can play", async () => {
  const t = await lockedFarm();
  await t.mutation(api.counter.increment, owner);
  await t.mutation(api.servers.join, {
    playerId: "outsider",
    code: "locked",
    password: "s3cret",
  });
  await t.mutation(api.players.heartbeat, outsider);
  await t.mutation(api.counter.increment, outsider);
});
