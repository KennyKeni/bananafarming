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
