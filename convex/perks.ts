import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { PERKS, pickPerk } from "./perks/config";
import { costAt, getSpecial } from "./upgrades/config";

const LOOTBOX_KEY = "lootbox";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("perks").collect();
    const ownedByKey: Record<string, number> = {};
    for (const row of rows) {
      ownedByKey[row.key] = row.owned;
    }
    const result: Record<string, { owned: number }> = {};
    for (const p of PERKS) {
      result[p.key] = { owned: ownedByKey[p.key] ?? 0 };
    }
    return result;
  },
});

export const lootboxCost = query({
  args: {},
  handler: async (ctx) => {
    const config = getSpecial(LOOTBOX_KEY);
    if (!config) throw new ConvexError({ code: "unknown_special", key: LOOTBOX_KEY });
    const row = await ctx.db
      .query("upgrades")
      .withIndex("by_key", (q) => q.eq("key", LOOTBOX_KEY))
      .first();
    const owned = row?.owned ?? 0;
    return {
      owned,
      cost: costAt(config.baseCost, owned, config.costMultiplier),
    };
  },
});

export const openLootbox = mutation({
  args: { playerId: v.string() },
  handler: async (ctx, _args) => {
    const config = getSpecial(LOOTBOX_KEY);
    if (!config) {
      throw new ConvexError({ code: "unknown_special", key: LOOTBOX_KEY });
    }
    const lootboxRow = await ctx.db
      .query("upgrades")
      .withIndex("by_key", (q) => q.eq("key", LOOTBOX_KEY))
      .first();
    const owned = lootboxRow?.owned ?? 0;
    const cost = costAt(config.baseCost, owned, config.costMultiplier);

    const counter = await ctx.db.query("counter").first();
    if (!counter) {
      throw new ConvexError({
        code: "insufficient_funds",
        key: LOOTBOX_KEY,
        cost,
        have: 0,
      });
    }
    if (counter.count < cost) {
      throw new ConvexError({
        code: "insufficient_funds",
        key: LOOTBOX_KEY,
        cost,
        have: counter.count,
      });
    }

    await ctx.db.patch(counter._id, { count: counter.count - cost });
    if (lootboxRow) {
      await ctx.db.patch(lootboxRow._id, { owned: owned + 1 });
    } else {
      await ctx.db.insert("upgrades", { key: LOOTBOX_KEY, owned: 1 });
    }

    const rolled = pickPerk(Math.random());
    const perkRow = await ctx.db
      .query("perks")
      .withIndex("by_key", (q) => q.eq("key", rolled.key))
      .first();
    if (perkRow) {
      await ctx.db.patch(perkRow._id, { owned: perkRow.owned + 1 });
    } else {
      await ctx.db.insert("perks", { key: rolled.key, owned: 1 });
    }

    return {
      key: rolled.key,
      name: rolled.name,
      emoji: rolled.emoji,
      target: rolled.target,
      multiplier: rolled.multiplier,
    };
  },
});
