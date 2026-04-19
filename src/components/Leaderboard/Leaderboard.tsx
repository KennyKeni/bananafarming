import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { usePlayerId } from "../../hooks/usePlayerId";
import { useServer } from "../../contexts/ServerContext";
import { cn } from "../../lib/cn";
import { LeaderboardRow } from "./LeaderboardRow";
import { YouRow } from "./YouRow";

const PANEL_ID = "leaderboard-panel";

const PANEL_BASE =
  "leaderboard-panel rounded-2xl border border-accent/25 bg-[rgba(42,26,12,0.92)] p-4 pb-5 text-left text-fg shadow-[0_12px_32px_rgba(0,0,0,0.4)]";

type Props = {
  activeCount?: number;
  optimisticBananas?: number;
  desktopExpanded?: boolean;
  onDesktopToggle?: () => void;
  mobileOpen?: boolean;
  mobileAnyOpen?: boolean;
  onMobileToggle?: () => void;
};

export function Leaderboard({
  activeCount,
  optimisticBananas = 0,
  desktopExpanded = true,
  onDesktopToggle,
  mobileOpen: mobileOpenProp,
  mobileAnyOpen,
  onMobileToggle,
}: Props = {}) {
  const playerId = usePlayerId();
  const { code: serverCode } = useServer();
  const data = useQuery(api.players.topLeaderboard, {
    playerId,
    serverCode,
  });
  const [internalOpen, setInternalOpen] = useState(false);
  const mobileOpen = mobileOpenProp ?? internalOpen;
  const toggleMobile = onMobileToggle ?? (() => setInternalOpen((v) => !v));
  const pillHidden = !!mobileAnyOpen;

  if (data === undefined) {
    return (
      <div
        className={PANEL_BASE}
        id={PANEL_ID}
        role="region"
        aria-label="Leaderboard"
      >
        Loading...
      </div>
    );
  }

  const { top, you } = data;
  const youInTop = you !== null && top.some((p) => p.playerId === playerId);

  return (
    <>
      {!pillHidden && (
        <button
          type="button"
          className="leaderboard-toggle fixed bottom-4 left-4 z-10 cursor-pointer rounded-full border-none bg-accent px-5 py-3 text-base font-bold tracking-wide text-[#2a1a0c] shadow-[0_6px_16px_rgba(0,0,0,0.45)] md:hidden focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          aria-expanded={mobileOpen}
          aria-controls={PANEL_ID}
          onClick={toggleMobile}
        >
          Ranks
        </button>
      )}
      <aside
        id={PANEL_ID}
        role="region"
        aria-label="Leaderboard"
        className={cn(
          PANEL_BASE,
          mobileOpen && "open",
          !desktopExpanded && "panel--collapsed",
        )}
      >
        <div className="panel-header relative">
          <h2 className="m-0 mb-3 text-[1.2rem] uppercase tracking-[0.05em] text-accent md:m-0">
            Top Bananas
            {activeCount !== undefined && (
              <span className="text-[0.8rem] font-medium tracking-[0.02em] normal-case text-muted">
                {" "}· {activeCount} online
              </span>
            )}
          </h2>
          <span className="panel-chevron" aria-hidden="true">
            ▾
          </span>
          <button
            type="button"
            className="panel-header-btn"
            aria-label={desktopExpanded ? "Hide leaderboard" : "Show leaderboard"}
            onClick={onDesktopToggle}
          />
          {mobileOpen && (
            <button
              type="button"
              className="panel-close"
              aria-label="Close leaderboard"
              onClick={toggleMobile}
            >
              ✕
            </button>
          )}
        </div>
        <div className="panel-body-wrap">
          <div className="panel-body">
            {you && (
              <p className="m-0 mb-3 text-[0.95rem] text-muted">
                You are{" "}
                <strong className="text-accent">
                  {you.name ?? "unnamed"}
                </strong>
                {you.rank === null && (
                  <span className="italic text-muted"> — not ranked</span>
                )}
              </p>
            )}
            <ol className="m-0 flex list-none flex-col gap-[0.45rem] p-0">
              {top.map((row, i) => {
                const isYou = row.playerId === playerId;
                return (
                  <LeaderboardRow
                    key={row.playerId}
                    playerId={row.playerId}
                    name={row.name}
                    clickBananas={
                      row.clickBananas + (isYou ? optimisticBananas : 0)
                    }
                    rank={i + 1}
                    isYou={isYou}
                  />
                );
              })}
            </ol>
            {you && !youInTop && top.length > 0 && (
              <YouRow
                rank={you.rank}
                name={you.name}
                clickBananas={you.clickBananas + optimisticBananas}
              />
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
