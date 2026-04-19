import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Cookie } from "./components/Cookie";
import { UpgradesPanel } from "./components/Upgrades";
import { Leaderboard } from "./components/Leaderboard";
import { FallingBananas } from "./components/FallingBananas";
import { SlotMachine } from "./components/Slot";
import { SettingsButton, ServerSettingsModal } from "./components/ServerSettings";
import { usePlayerId } from "./hooks/usePlayerId";
import { usePendingOwnClicks } from "./hooks/usePendingOwnClicks";
import { ServerProvider, useServer } from "./contexts/ServerContext";
import {
  totalClickPower,
  type UpgradeKey,
} from "../convex/upgrades/config";
import type { PerkTarget } from "../convex/perks/config";
import { cn } from "./lib/cn";

const HEARTBEAT_INTERVAL_MS = 15_000;

type SidePanel = "ranks" | "shop";

function AppInner() {
  const playerId = usePlayerId();
  const { code: serverCode, server } = useServer();
  const me = useQuery(api.players.me, { playerId, serverCode });
  const activeCount = useQuery(api.players.activeCount, { serverCode });
  const counter = useQuery(api.counter.get, { serverCode, playerId });
  const upgrades = useQuery(api.upgrades.list, { serverCode, playerId });
  const multipliers = useQuery(api.perks.multipliers, { serverCode, playerId });
  const heartbeat = useMutation(api.players.heartbeat);
  const pendingClicks = usePendingOwnClicks();
  const [expandedSide, setExpandedSide] = useState<SidePanel>("ranks");
  const [mobileOpen, setMobileOpen] = useState<SidePanel | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const needsName = me === null || (me && me.nameClaimedAt == null);
  const anyMobileOpen = mobileOpen !== null;

  const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
  if (upgrades) {
    for (const [key, row] of Object.entries(upgrades) as [
      UpgradeKey,
      { owned: number },
    ][]) {
      ownedByKey[key] = row.owned;
    }
  }
  const mulByTarget = (multipliers ?? {}) as Partial<Record<PerkTarget, number>>;
  const clickPower = totalClickPower(ownedByKey, mulByTarget);
  const optimisticBananas = pendingClicks.pending * clickPower;

  useEffect(() => {
    void heartbeat({ playerId, serverCode });
    const id = setInterval(() => {
      void heartbeat({ playerId, serverCode });
    }, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(id);
  }, [heartbeat, playerId, serverCode]);

  return (
    <main
      className={cn(
        "app relative z-10 flex flex-1 flex-col items-center gap-5 px-4 pt-4 pb-[5.5rem] text-center md:pb-8",
        anyMobileOpen && "app--drawer-open",
      )}
    >
      <FallingBananas upgrades={upgrades} />
      <SettingsButton onClick={() => setSettingsOpen(true)} />
      {settingsOpen && (
        <ServerSettingsModal onClose={() => setSettingsOpen(false)} />
      )}
      <div className="game-layout flex w-full max-w-[1100px] flex-col items-center gap-6 max-md:flex-1 max-md:justify-center md:flex-1 md:grid md:grid-cols-[1fr_minmax(280px,340px)] md:items-stretch md:gap-8 md:px-4">
        <div className="contents md:flex md:flex-col md:items-center md:justify-center md:gap-4">
          <header>
            <h1 className="m-0 text-[clamp(1.75rem,4.5vw,2.75rem)] font-bold leading-[1.1] -tracking-[0.02em] text-accent [text-shadow:0_2px_0_rgba(0,0,0,0.4)]">
              Banana Farm
            </h1>
            <p className="subtitle m-0 mt-1 text-base text-muted">
              🍌 {server?.name ?? "Loading..."}
              {activeCount !== undefined && (
                <> · {activeCount} clicking now</>
              )}{" "}
              🍌
            </p>
          </header>
          <Cookie
            counter={counter}
            upgrades={upgrades}
            multipliers={multipliers}
            pendingOwnClicks={pendingClicks.pending}
            pendingOwnClicksRef={pendingClicks.pendingRef}
            onBumpPending={pendingClicks.bump}
          />
        </div>
        <div className="contents md:flex md:min-h-0 md:flex-col md:justify-center md:gap-4">
          <Leaderboard
            activeCount={activeCount}
            optimisticBananas={optimisticBananas}
            desktopExpanded={expandedSide === "ranks"}
            onDesktopToggle={() =>
              setExpandedSide((s) => (s === "shop" ? "ranks" : "shop"))
            }
            mobileOpen={mobileOpen === "ranks"}
            mobileAnyOpen={anyMobileOpen}
            onMobileToggle={() =>
              setMobileOpen((s) => (s === "ranks" ? null : "ranks"))
            }
          />
          <UpgradesPanel
            counter={counter}
            upgrades={upgrades}
            multipliers={multipliers}
            optimisticBananas={optimisticBananas}
            desktopExpanded={expandedSide === "shop"}
            onDesktopToggle={() =>
              setExpandedSide((s) => (s === "shop" ? "ranks" : "shop"))
            }
            mobileOpen={mobileOpen === "shop"}
            mobileAnyOpen={anyMobileOpen}
            onMobileToggle={() =>
              setMobileOpen((s) => (s === "shop" ? null : "shop"))
            }
          />
        </div>
      </div>
      {needsName && (
        <SlotMachine
          playerId={playerId}
          serverCode={serverCode}
          onDone={() => {}}
        />
      )}
    </main>
  );
}

function App() {
  return (
    <ServerProvider>
      <AppInner />
    </ServerProvider>
  );
}

export default App;
