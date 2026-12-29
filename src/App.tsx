import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Cookie } from "./components/Cookie";
import { UpgradesPanel } from "./components/Upgrades";
import { PerksPanel } from "./components/Perks";
import { Leaderboard } from "./components/Leaderboard";
import { FallingBananas } from "./components/FallingBananas";
import { SlotMachine } from "./components/Slot";
import { SettingsButton, ServerSettingsModal } from "./components/ServerSettings";
import { usePlayerId } from "./hooks/usePlayerId";
import { useLiveCounter } from "./hooks/useLiveCounter";
import { usePendingOwnClicks } from "./hooks/usePendingOwnClicks";
import { ServerProvider, useServer } from "./contexts/ServerContext";
import {
  totalClickPower,
  type UpgradeKey,
} from "../convex/upgrades/config";
import type { PerkTarget } from "../convex/perks/config";
import { cn } from "./lib/cn";
import { syncServerClock } from "./lib/serverClock";

const HEARTBEAT_INTERVAL_MS = 60_000;

type SidePanel = "ranks" | "shop" | "perks";

function AppInner() {
  const playerId = usePlayerId();
  const { code: serverCode, server } = useServer();
  const me = useQuery(api.players.me, { playerId, serverCode });
  const activeCount = useQuery(api.players.activeCount, { serverCode });
  const counter = useLiveCounter(
    useQuery(api.counter.get, { serverCode, playerId }),
  );
  const upgrades = useQuery(api.upgrades.list, { serverCode, playerId });
  const multipliers = useQuery(api.perks.multipliers, { serverCode, playerId });
  const heartbeat = useMutation(api.players.heartbeat);
  const pendingClicks = usePendingOwnClicks();
  const [expandedSide, setExpandedSide] = useState<SidePanel>("ranks");
  const [mobileOpen, setMobileOpen] = useState<SidePanel | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const needsName = me === null || (me && me.nameClaimedAt == null);
  const anyMobileOpen = mobileOpen !== null;

  const PANEL_ORDER: SidePanel[] = ["ranks", "shop", "perks"];
  const selectPanel = (target: SidePanel) =>
    setExpandedSide((s) => {
      if (s !== target) return target;
      const idx = PANEL_ORDER.indexOf(s);
      return PANEL_ORDER[(idx + 1) % PANEL_ORDER.length];
    });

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
    const beat = async () => {
      if (document.hidden) return;
      const sentAt = Date.now();
      syncServerClock(await heartbeat({ playerId, serverCode }), sentAt);
    };
    void beat();
    const id = setInterval(() => void beat(), HEARTBEAT_INTERVAL_MS);
    const onVisible = () => void beat();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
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
            onBumpPending={pendingClicks.bump}
          />
        </div>
        <div className="contents md:flex md:min-h-0 md:flex-col md:justify-center md:gap-4">
          <Leaderboard
            activeCount={activeCount}
            optimisticBananas={optimisticBananas}
            desktopExpanded={expandedSide === "ranks"}
            onDesktopToggle={() => selectPanel("ranks")}
            mobileOpen={mobileOpen === "ranks"}
            mobileAnyOpen={anyMobileOpen}
            onMobileToggle={() =>
              setMobileOpen((s) => (s === "ranks" ? null : "ranks"))
            }
          />
          <UpgradesPanel
            counter={counter}
            upgrades={upgrades}
            optimisticBananas={optimisticBananas}
            desktopExpanded={expandedSide === "shop"}
            onDesktopToggle={() => selectPanel("shop")}
            mobileOpen={mobileOpen === "shop"}
            mobileAnyOpen={anyMobileOpen}
            onMobileToggle={() =>
              setMobileOpen((s) => (s === "shop" ? null : "shop"))
            }
          />
          <PerksPanel
            counter={counter}
            multipliers={multipliers}
            optimisticBananas={optimisticBananas}
            desktopExpanded={expandedSide === "perks"}
            onDesktopToggle={() => selectPanel("perks")}
            mobileOpen={mobileOpen === "perks"}
            mobileAnyOpen={anyMobileOpen}
            onMobileToggle={() =>
              setMobileOpen((s) => (s === "perks" ? null : "perks"))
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
