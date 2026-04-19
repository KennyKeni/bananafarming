import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const renameProfile = internalMutation({
  args: {
    serverCode: v.string(),
    currentName: v.string(),
    newName: v.string(),
  },
  handler: async (ctx, args) => {
    const trimmed = args.newName.trim();
    if (trimmed.length === 0) {
      throw new ConvexError({ code: "invalid_name" });
    }
    const server = await ctx.db
      .query("servers")
      .withIndex("by_code", (q) => q.eq("code", args.serverCode))
      .first();
    if (!server) {
      throw new ConvexError({
        code: "unknown_server",
        serverCode: args.serverCode,
      });
    }

    const profiles = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_server_and_player", (q) => q.eq("serverId", server._id))
      .collect();
    const target = profiles.find((p) => p.name === args.currentName);
    if (!target) {
      throw new ConvexError({
        code: "profile_not_found",
        currentName: args.currentName,
      });
    }
    const collision = profiles.find(
      (p) => p.name === trimmed && p._id !== target._id,
    );
    if (collision) {
      throw new ConvexError({ code: "name_taken", newName: trimmed });
    }

    await ctx.db.patch(target._id, {
      name: trimmed,
      nameClaimedAt: target.nameClaimedAt ?? Date.now(),
    });
    return {
      playerId: target.playerId,
      oldName: args.currentName,
      newName: trimmed,
    };
  },
});
