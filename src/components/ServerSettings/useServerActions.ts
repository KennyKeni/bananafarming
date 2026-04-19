import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function useServerActions(playerId: string) {
  const createMutation = useMutation(api.servers.create);
  const joinMutation = useMutation(api.servers.join);
  const leaveMutation = useMutation(api.servers.leave);
  const publicList = useQuery(api.servers.listPublic, {});
  const myMemberships = useQuery(api.servers.myMemberships, { playerId });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function errorMessage(e: unknown): string {
    if (typeof e === "object" && e !== null) {
      const data = (e as { data?: unknown }).data;
      if (
        typeof data === "object" &&
        data !== null &&
        "code" in data &&
        typeof (data as { code?: unknown }).code === "string"
      ) {
        return (data as { code: string }).code;
      }
      if ("message" in e && typeof (e as { message?: unknown }).message === "string") {
        return (e as { message: string }).message;
      }
    }
    return "Something went wrong";
  }

  const wrap = async <T>(fn: () => Promise<T>): Promise<T | null> => {
    setPending(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(errorMessage(e));
      return null;
    } finally {
      setPending(false);
    }
  };

  return {
    publicList,
    myMemberships,
    pending,
    error,
    clearError: () => setError(null),
    createServer: (args: {
      code?: string;
      name: string;
      mode: "communal" | "independent";
      isPublic: boolean;
      password?: string;
    }) =>
      wrap(async () =>
        createMutation({
          playerId,
          name: args.name,
          mode: args.mode,
          isPublic: args.isPublic,
          ...(args.code ? { code: args.code } : {}),
          ...(args.password ? { password: args.password } : {}),
        }),
      ),
    joinServer: (args: { code: string; password?: string }) =>
      wrap(async () =>
        joinMutation({
          playerId,
          code: args.code,
          ...(args.password ? { password: args.password } : {}),
        }),
      ),
    leaveServer: (code: string) =>
      wrap(async () => leaveMutation({ playerId, code })),
  };
}
