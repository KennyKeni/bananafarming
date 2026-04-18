import { internalMutation } from "./_generated/server";
import { totalCps, type UpgradeKey } from "./upgrades/config";
import type { PerkKey } from "./perks/config";

export const tickOnce = internalMutation({
  args: {},
  handler: async (ctx) => {
    const counter = await ctx.db.query("counter").first();
    if (!counter) return;
    const rows = await ctx.db.query("upgrades").collect();
    const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
    for (const row of rows) {
      ownedByKey[row.key as UpgradeKey] = row.owned;
    }
    const perkRows = await ctx.db.query("perks").collect();
    const perksOwnedByKey: Partial<Record<PerkKey, number>> = {};
    for (const row of perkRows) {
      perksOwnedByKey[row.key as PerkKey] = row.owned;
    }
    const cps = totalCps(ownedByKey, perksOwnedByKey);
    if (cps <= 0) return;
    await ctx.db.patch(counter._id, { count: counter.count + cps });
  },
});
