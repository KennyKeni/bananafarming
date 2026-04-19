import { useState } from "react";

type Props = {
  currentCode: string;
  currentName: string;
  currentMode: "communal" | "independent";
  memberCount: number | undefined;
  hasPassword: boolean;
  onLeave: () => void;
  canLeave: boolean;
};

export function CurrentServerTab({
  currentCode,
  currentName,
  currentMode,
  memberCount,
  hasPassword,
  onLeave,
  canLeave,
}: Props) {
  const [copied, setCopied] = useState(false);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };
  return (
    <div className="current-server flex flex-col gap-3" role="group" aria-label="Current server">
      <div>
        <div className="text-[0.8rem] uppercase tracking-wide text-muted">Name</div>
        <div className="text-lg font-semibold text-accent">{currentName}</div>
      </div>
      <div>
        <div className="text-[0.8rem] uppercase tracking-wide text-muted">Code</div>
        <button
          type="button"
          onClick={copyCode}
          className="mt-1 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-accent/30 bg-black/30 px-3 py-1.5 font-mono text-base text-fg hover:bg-black/40 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          aria-label={`Copy server code ${currentCode}`}
        >
          <span>{currentCode}</span>
          <span className="text-xs text-muted">{copied ? "copied" : "copy"}</span>
        </button>
      </div>
      <div className="flex gap-3">
        <div>
          <div className="text-[0.8rem] uppercase tracking-wide text-muted">Mode</div>
          <div className="text-base text-fg">
            {currentMode === "communal" ? "Communal" : "Independent"}
          </div>
        </div>
        <div>
          <div className="text-[0.8rem] uppercase tracking-wide text-muted">Members</div>
          <div className="text-base text-fg">{memberCount ?? "—"}</div>
        </div>
        <div>
          <div className="text-[0.8rem] uppercase tracking-wide text-muted">Access</div>
          <div className="text-base text-fg">{hasPassword ? "🔒 Private" : "Open"}</div>
        </div>
      </div>
      <button
        type="button"
        onClick={onLeave}
        disabled={!canLeave}
        className="mt-2 self-start cursor-pointer rounded-lg border border-[#ff9a8a]/40 bg-[rgba(255,154,138,0.08)] px-4 py-2 text-sm text-[#ff9a8a] hover:bg-[rgba(255,154,138,0.18)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
      >
        Leave server
      </button>
      {!canLeave && (
        <p className="m-0 text-[0.8rem] text-muted">
          You can't leave the default <code>public</code> server.
        </p>
      )}
    </div>
  );
}
