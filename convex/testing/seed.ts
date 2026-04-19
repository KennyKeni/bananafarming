import type { TestConvex } from "convex-test";
import type schemaMod from "../schema";

type Schema = typeof schemaMod;

export async function seedServer(
  t: TestConvex<Schema>,
  opts: {
    code?: string;
    name?: string;
    mode?: "communal" | "independent";
    isPublic?: boolean;
    createdAt?: number;
  } = {},
) {
  const code = opts.code ?? "public";
  return await t.run(async (ctx) =>
    ctx.db.insert("servers", {
      code,
      name: opts.name ?? code,
      mode: opts.mode ?? "communal",
      isPublic: opts.isPublic ?? true,
      createdAt: opts.createdAt ?? Date.now(),
    }),
  );
}
