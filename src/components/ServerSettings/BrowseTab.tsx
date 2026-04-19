import { useState } from "react";

type ServerSummary = {
  code: string;
  name: string;
  mode: "communal" | "independent";
  hasPassword: boolean;
  memberCount: number;
};

type Props = {
  publicServers: ServerSummary[] | undefined;
  currentCode: string;
  pending: boolean;
  onJoin: (args: { code: string; password?: string }) => void;
};

export function BrowseTab({
  publicServers,
  currentCode,
  pending,
  onJoin,
}: Props) {
  const [joinCode, setJoinCode] = useState("");
  const [joinPassword, setJoinPassword] = useState("");
  const [promptFor, setPromptFor] = useState<ServerSummary | null>(null);
  const [promptPassword, setPromptPassword] = useState("");

  const submitJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoin({
      code: joinCode.trim().toLowerCase(),
      password: joinPassword || undefined,
    });
  };

  const clickJoinRow = (srv: ServerSummary) => {
    if (srv.hasPassword) {
      setPromptFor(srv);
      setPromptPassword("");
    } else {
      onJoin({ code: srv.code });
    }
  };

  const submitPromptJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptFor) return;
    onJoin({ code: promptFor.code, password: promptPassword });
    setPromptFor(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submitJoinByCode} className="flex flex-col gap-2" aria-label="Join by code">
        <label className="text-[0.8rem] uppercase tracking-wide text-muted">
          Join by code
        </label>
        <div className="flex gap-2">
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="code"
            aria-label="Server code"
            className="flex-1 rounded-lg border border-accent/30 bg-black/30 px-3 py-2 font-mono text-base text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          />
          <input
            value={joinPassword}
            onChange={(e) => setJoinPassword(e.target.value)}
            placeholder="password (optional)"
            type="password"
            aria-label="Server password"
            className="flex-1 rounded-lg border border-accent/30 bg-black/30 px-3 py-2 text-base text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          />
        </div>
        <button
          type="submit"
          disabled={pending || !joinCode.trim()}
          className="cursor-pointer rounded-lg bg-accent px-4 py-2 font-bold text-[#2a1a0c] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
        >
          Join
        </button>
      </form>

      <div>
        <div className="mb-2 text-[0.8rem] uppercase tracking-wide text-muted">
          Public servers
        </div>
        {publicServers === undefined ? (
          <div className="text-muted">Loading...</div>
        ) : publicServers.length === 0 ? (
          <div className="text-muted">No public servers yet.</div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0" data-testid="public-server-list">
            {publicServers.map((s) => {
              const isCurrent = s.code === currentCode;
              return (
                <li
                  key={s.code}
                  className="flex items-center justify-between gap-2 rounded-lg border border-accent/15 bg-black/20 px-3 py-2"
                >
                  <div className="flex min-w-0 flex-col">
                    <div className="truncate font-semibold text-fg">
                      {s.hasPassword ? "🔒 " : ""}
                      {s.name}
                    </div>
                    <div className="text-xs text-muted">
                      <span className="font-mono">{s.code}</span> ·{" "}
                      {s.mode === "communal" ? "Communal" : "Independent"} ·{" "}
                      {s.memberCount}{" "}
                      {s.memberCount === 1 ? "member" : "members"}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg border border-accent/40 bg-accent/15 px-3 py-1 text-sm text-accent hover:bg-accent/25 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
                    onClick={() => clickJoinRow(s)}
                    disabled={pending || isCurrent}
                  >
                    {isCurrent ? "Current" : "Join"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {promptFor && (
        <form
          onSubmit={submitPromptJoin}
          className="flex flex-col gap-2 rounded-lg border border-accent/30 bg-black/40 p-3"
          aria-label={`Password prompt for ${promptFor.name}`}
        >
          <div className="text-sm text-fg">
            <span className="font-semibold text-accent">{promptFor.name}</span>{" "}
            requires a password.
          </div>
          <input
            autoFocus
            value={promptPassword}
            onChange={(e) => setPromptPassword(e.target.value)}
            placeholder="password"
            type="password"
            aria-label="Password"
            className="rounded-lg border border-accent/30 bg-black/30 px-3 py-2 text-base text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPromptFor(null)}
              className="cursor-pointer rounded-lg border border-accent/30 bg-transparent px-3 py-1.5 text-sm text-muted hover:text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="cursor-pointer rounded-lg bg-accent px-4 py-1.5 text-sm font-bold text-[#2a1a0c] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
            >
              Join
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
