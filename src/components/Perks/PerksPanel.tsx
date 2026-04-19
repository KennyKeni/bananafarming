import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { SPECIALS } from "../../../convex/upgrades/config";
import {
  CRITBOX_COST,
  TARGETS,
  type PerkTarget,
} from "../../../convex/perks/config";
import { usePlayerId } from "../../hooks/usePlayerId";
import { useServer } from "../../contexts/ServerContext";
import { cn } from "../../lib/cn";
import { LootboxModal } from "../Lootbox";
import { CritboxModal } from "../Critbox";
import { LootboxRow } from "./LootboxRow";
import { PerksCollected } from "./PerksCollected";
import { useLootbox } from "./useLootbox";
import { useCritbox } from "./useCritbox";

const PANEL_ID = "perks-panel";

const PANEL_BASE =
  "perks-panel rounded-2xl border border-accent/25 bg-[rgba(42,26,12,0.92)] px-[0.85rem] pt-[0.85rem] pb-4 text-left text-fg shadow-[0_12px_32px_rgba(0,0,0,0.4)]";

type Props = {
  counter: { count: number } | null | undefined;
  multipliers: Record<PerkTarget, number> | undefined;
  optimisticBananas?: number;
  desktopExpanded?: boolean;
  onDesktopToggle?: () => void;
  mobileOpen?: boolean;
  mobileAnyOpen?: boolean;
  onMobileToggle?: () => void;
};

export function PerksPanel({
  counter,
  multipliers,
  optimisticBananas = 0,
  desktopExpanded = true,
  onDesktopToggle,
  mobileOpen: mobileOpenProp,
  mobileAnyOpen,
  onMobileToggle,
}: Props) {
  const playerId = usePlayerId();
  const { code: serverCode, server } = useServer();
  const lootboxInfo = useQuery(api.perks.lootboxCost, { serverCode, playerId });
  const critboxInfo = useQuery(api.perks.critboxCost, { serverCode, playerId });
  const critChance = useQuery(api.perks.critChance, { serverCode, playerId });
  const critMultiplier = useQuery(api.perks.critMultiplier, {
    serverCode,
    playerId,
  });
  const resetPerks = useMutation(api.perks.resetPerks);
  const resetCrits = useMutation(api.perks.resetCrits);
  const [internalOpen, setInternalOpen] = useState(false);
  const lootbox = SPECIALS.find((s) => s.key === "lootbox")!;
  const mobileOpen = mobileOpenProp ?? internalOpen;
  const toggleMobile = onMobileToggle ?? (() => setInternalOpen((v) => !v));
  const pillHidden = !!mobileAnyOpen;
  const { opening, rolled, open, dismiss } = useLootbox(playerId, serverCode);
  const critbox = useCritbox(playerId, serverCode);

  if (counter === undefined) {
    return (
      <div className={PANEL_BASE} id={PANEL_ID} role="region" aria-label="Perks">
        Loading...
      </div>
    );
  }

  const count = (counter?.count ?? 0) + optimisticBananas;
  const lootboxCost = lootboxInfo?.cost ?? lootbox.baseCost;
  const lootboxDisabled = count < lootboxCost || opening;
  const critboxCost = critboxInfo?.cost ?? CRITBOX_COST;
  const critboxDisabled = count < critboxCost || critbox.opening;
  const critChanceValue = critChance ?? 0;
  const critMultValue = critMultiplier ?? 0;
  const showCritStat = critChanceValue > 0 || critMultValue > 0;
  const interestingTargets = multipliers
    ? TARGETS.filter((t) => (multipliers[t] ?? 1) !== 1)
    : [];

  return (
    <>
      {!pillHidden && (
        <button
          type="button"
          className="perks-toggle fixed bottom-4 left-1/2 z-10 -translate-x-1/2 cursor-pointer rounded-full border-none bg-accent px-5 py-3 text-base font-bold tracking-wide text-[#2a1a0c] shadow-[0_6px_16px_rgba(0,0,0,0.45)] md:hidden focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          aria-expanded={mobileOpen}
          aria-controls={PANEL_ID}
          onClick={toggleMobile}
        >
          Perks
        </button>
      )}
      <aside
        id={PANEL_ID}
        role="region"
        aria-label="Perks"
        className={cn(
          PANEL_BASE,
          mobileOpen && "open",
          !desktopExpanded && "panel--collapsed",
        )}
      >
        <div className="panel-header relative">
          <h2 className="m-0 mb-3 text-[1.25rem] uppercase tracking-[0.05em] text-accent md:m-0">
            Perks
          </h2>
          <span className="panel-chevron" aria-hidden="true">
            ▾
          </span>
          <button
            type="button"
            className="panel-header-btn"
            aria-label={desktopExpanded ? "Hide perks" : "Show perks"}
            onClick={onDesktopToggle}
          />
          {mobileOpen && (
            <button
              type="button"
              className="panel-close"
              aria-label="Close perks"
              onClick={toggleMobile}
            >
              ✕
            </button>
          )}
        </div>
        <div className="panel-body-wrap">
          <div className="panel-body">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              <LootboxRow
                emoji={lootbox.emoji}
                name={lootbox.name}
                cost={lootboxCost}
                disabled={lootboxDisabled}
                onClick={() => void open()}
              />
              <LootboxRow
                emoji="♻️"
                name="Reset Perks"
                cost={0}
                disabled={false}
                onClick={() => void resetPerks({ serverCode, playerId })}
                testId="special-row-reset-perks"
                summary={
                  server?.mode === "communal"
                    ? "clear all perk rolls on this farm"
                    : "clear your perk rolls"
                }
              />
              <LootboxRow
                emoji="⚡"
                name="Critbox"
                cost={critboxCost}
                disabled={critboxDisabled}
                onClick={() => void critbox.open()}
                testId="special-row-critbox"
                summary="±1% crit chance and ±1 crit multiplier"
              />
              <LootboxRow
                emoji="♻️"
                name="Reset Crits"
                cost={0}
                disabled={false}
                onClick={() => void resetCrits({ serverCode, playerId })}
                testId="special-row-reset-crits"
                summary={
                  server?.mode === "communal"
                    ? "clear all crit rolls on this farm"
                    : "clear your crit rolls"
                }
              />
            </ul>
            {showCritStat && (
              <p
                className="mt-3 text-[0.9rem] text-muted"
                data-testid="crit-stat"
              >
                Crit:{" "}
                <span className="font-bold text-accent">
                  {Math.round(critChanceValue * 100)}%
                </span>
                {" × "}
                <span className="font-bold text-accent">
                  {critMultValue}
                </span>
              </p>
            )}
            {multipliers && (
              <PerksCollected
                targets={interestingTargets}
                multipliers={multipliers}
              />
            )}
          </div>
        </div>
      </aside>
      {rolled && (
        <LootboxModal
          roll={rolled}
          onClose={dismiss}
          onSpinAgain={open}
          canSpinAgain={count >= lootboxCost && !opening}
        />
      )}
      {critbox.rolled && (
        <CritboxModal
          roll={critbox.rolled}
          onClose={critbox.dismiss}
          onSpinAgain={critbox.open}
          canSpinAgain={count >= critboxCost && !critbox.opening}
        />
      )}
    </>
  );
}
