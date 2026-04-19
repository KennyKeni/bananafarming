import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useActiveServerCode } from "../hooks/useActiveServerCode";

export type ServerInfo = {
  code: string;
  name: string;
  mode: "communal" | "independent";
  isPublic: boolean;
  hasPassword: boolean;
  memberCount: number;
};

export type ServerContextValue = {
  code: string;
  setCode: (next: string) => void;
  server: ServerInfo | null | undefined;
};

const DEFAULT_VALUE: ServerContextValue = {
  code: "public",
  setCode: () => {},
  server: undefined,
};

const ServerContext = createContext<ServerContextValue>(DEFAULT_VALUE);

export function ServerProvider({ children }: { children: ReactNode }) {
  const { code, setCode } = useActiveServerCode();
  const server = useQuery(api.servers.getByCode, { code });
  const value = useMemo(
    () => ({ code, setCode, server: server as ServerInfo | null | undefined }),
    [code, setCode, server],
  );
  return (
    <ServerContext.Provider value={value}>{children}</ServerContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useServer(): ServerContextValue {
  return useContext(ServerContext);
}
