import { ConvexError } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export type ServerMode = "communal" | "independent";

export type ScopedServer = {
  serverId: Id<"servers">;
  mode: ServerMode;
  scopePlayerId: string | undefined;
};

export async function resolveServerScope(
  ctx: QueryCtx | MutationCtx,
  args: { serverCode: string; playerId: string },
): Promise<ScopedServer> {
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
  return {
    serverId: server._id,
    mode: server.mode,
    scopePlayerId:
      server.mode === "independent" ? args.playerId : undefined,
  };
}

// Use in every client-callable mutation. Joining is what checks a farm's
// password, so writes to a protected farm require an existing profile.
export async function resolveWritableScope(
  ctx: MutationCtx,
  args: { serverCode: string; playerId: string },
): Promise<ScopedServer> {
  const scope = await resolveServerScope(ctx, args);
  const server = await ctx.db.get(scope.serverId);
  if (server?.passwordHash) {
    const profile = await ctx.db
      .query("playerServerProfiles")
      .withIndex("by_player_and_server", (q) =>
        q.eq("playerId", args.playerId).eq("serverId", scope.serverId),
      )
      .first();
    if (!profile) throw new ConvexError({ code: "password_required" });
  }
  return scope;
}
