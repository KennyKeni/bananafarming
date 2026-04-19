import { useState } from "react";
import { usePlayerId } from "../../hooks/usePlayerId";
import { useServer } from "../../contexts/ServerContext";
import { BrowseTab } from "./BrowseTab";
import { CreateTab } from "./CreateTab";
import { CurrentServerTab } from "./CurrentServerTab";
import { useServerActions } from "./useServerActions";
import { cn } from "../../lib/cn";

type Tab = "current" | "browse" | "create";

type Props = {
  onClose: () => void;
};

const TAB_BASE =
  "cursor-pointer rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]";

export function ServerSettingsModal({ onClose }: Props) {
  const playerId = usePlayerId();
  const { code: currentCode, setCode, server } = useServer();
  const actions = useServerActions(playerId);
  const [tab, setTab] = useState<Tab>("current");

  const handleCreate = async (args: Parameters<typeof actions.createServer>[0]) => {
    const result = await actions.createServer(args);
    if (result?.code) {
      setCode(result.code);
      onClose();
    }
  };

  const handleJoin = async (args: { code: string; password?: string }) => {
    const result = await actions.joinServer(args);
    if (result?.ok) {
      setCode(result.code);
      onClose();
    }
  };

  const handleLeave = async () => {
    if (currentCode === "public") return;
    const leaving = currentCode;
    const result = await actions.leaveServer(leaving);
    if (result?.ok) {
      setCode("public");
      onClose();
    }
  };

  return (
    <div
      className="server-settings-overlay fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(10,6,2,0.75)] p-4 backdrop-blur-sm animate-slot-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Server settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="server-settings-card flex max-h-[90vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[1.25rem] border border-accent/40 bg-gradient-to-b from-[rgba(54,34,14,0.98)] to-[rgba(42,26,12,0.98)] text-left text-fg shadow-[0_24px_48px_rgba(0,0,0,0.6),0_0_0_4px_rgba(243,179,74,0.08)]">
        <div className="flex items-center justify-between gap-2 border-b border-accent/20 px-5 py-3">
          <h2 className="m-0 text-[1.2rem] tracking-wide text-accent">
            Server settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="cursor-pointer rounded-lg px-2 py-1 text-lg text-muted hover:text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          >
            ✕
          </button>
        </div>
        <div
          className="flex gap-2 border-b border-accent/10 px-5 py-2"
          role="tablist"
          aria-label="Settings tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "current"}
            className={cn(
              TAB_BASE,
              tab === "current"
                ? "bg-accent/15 text-accent"
                : "text-muted hover:text-fg",
            )}
            onClick={() => setTab("current")}
          >
            Current
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "browse"}
            className={cn(
              TAB_BASE,
              tab === "browse"
                ? "bg-accent/15 text-accent"
                : "text-muted hover:text-fg",
            )}
            onClick={() => setTab("browse")}
          >
            Browse
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "create"}
            className={cn(
              TAB_BASE,
              tab === "create"
                ? "bg-accent/15 text-accent"
                : "text-muted hover:text-fg",
            )}
            onClick={() => setTab("create")}
          >
            Create
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {tab === "current" &&
            (server ? (
              <CurrentServerTab
                currentCode={server.code}
                currentName={server.name}
                currentMode={server.mode}
                memberCount={
                  actions.myMemberships?.find((m) => m.code === server.code)
                    ?.memberCount
                }
                hasPassword={server.hasPassword}
                onLeave={handleLeave}
                canLeave={currentCode !== "public"}
              />
            ) : (
              <p className="m-0 text-muted">Loading...</p>
            ))}
          {tab === "browse" && (
            <BrowseTab
              publicServers={actions.publicList ?? undefined}
              currentCode={currentCode}
              pending={actions.pending}
              onJoin={handleJoin}
            />
          )}
          {tab === "create" && (
            <CreateTab pending={actions.pending} onCreate={handleCreate} />
          )}
          {actions.error && (
            <p
              className="mt-3 rounded-lg border border-[#ff9a8a]/40 bg-[rgba(255,154,138,0.08)] px-3 py-2 text-sm text-[#ff9a8a]"
              role="alert"
            >
              {actions.error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
