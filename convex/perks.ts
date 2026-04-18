import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  LOOTBOX_COST,
  TARGETS,
  effectiveMultipliers,
  pickLootboxRoll,
  type PerkTarget,
} from "./perks/config";

export const multipliers = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("perkRolls").collect();
    return effectiveMultipliers(rows);
  },
});

export const recentRolls = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    const cap = limit ?? 20;
    const rows = await ctx.db
      .query("perkRolls")
      .withIndex("by_rolledAt")
      .order("desc")
      .take(cap);
    return rows.map((r) => ({
      target: r.target,
      multiplier: r.multiplier,
      rolledAt: r.rolledAt,
      playerId: r.playerId,
    }));
  },
});

export const lootboxCost = query({
  args: {},
  handler: async () => {
    return { cost: LOOTBOX_COST };
  },
});

export const openLootbox = mutation({
  args: { playerId: v.string() },
  handler: async (ctx, { playerId }) => {
    const counter = await ctx.db.query("counter").first();
    if (!counter) {
      throw new ConvexError({
        code: "insufficient_funds",
        cost: LOOTBOX_COST,
        have: 0,
      });
    }
    if (counter.count < LOOTBOX_COST) {
      throw new ConvexError({
        code: "insufficient_funds",
        cost: LOOTBOX_COST,
        have: counter.count,
      });
    }

    await ctx.db.patch(counter._id, { count: counter.count - LOOTBOX_COST });

    const rolled = pickLootboxRoll(Math.random(), Math.random());
    await ctx.db.insert("perkRolls", {
      target: rolled.target,
      multiplier: rolled.multiplier,
      rolledAt: Date.now(),
      playerId,
    });

    return rolled;
  },
});

// Compile-time reference so TARGETS stays tree-shakeable but typed.
export const _targets: readonly PerkTarget[] = TARGETS;
