import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { UPGRADES } from "../../../convex/upgrades/config";
import { usePlayerId } from "../../hooks/usePlayerId";
import { useServer } from "../../contexts/ServerContext";
import { cn } from "../../lib/cn";
import { UpgradeRow } from "./UpgradeRow";

const PANEL_ID = "upgrades-panel";

const PANEL_BASE =
  "upgrades-panel rounded-2xl border border-accent/25 bg-[rgba(42,26,12,0.92)] px-[0.85rem] pt-[0.85rem] pb-4 text-left text-fg shadow-[0_12px_32px_rgba(0,0,0,0.4)]";

type Props = {
  counter: { count: number } | null | undefined;
  upgrades: Record<string, { owned: number; cost: number }> | undefined;
  optimisticBananas?: number;
  desktopExpanded?: boolean;
  onDesktopToggle?: () => void;
  mobileOpen?: boolean;
  mobileAnyOpen?: boolean;
  onMobileToggle?: () => void;
};

export function UpgradesPanel({
  counter,
  upgrades: list,
  optimisticBananas = 0,
  desktopExpanded = true,
  onDesktopToggle,
  mobileOpen: mobileOpenProp,
  mobileAnyOpen,
  onMobileToggle,
}: Props) {
  const playerId = usePlayerId();
  const { code: serverCode } = useServer();
  const buy = useMutation(api.upgrades.buy);
  const [internalOpen, setInternalOpen] = useState(false);
  const mobileOpen = mobileOpenProp ?? internalOpen;
  const toggleMobile = onMobileToggle ?? (() => setInternalOpen((v) => !v));
  const pillHidden = !!mobileAnyOpen;

  if (counter === undefined || list === undefined) {
    return (
      <div className={PANEL_BASE} id={PANEL_ID} role="region" aria-label="Shop">
        Loading...
      </div>
    );
  }

  const count = (counter?.count ?? 0) + optimisticBananas;

  return (
    <>
      {!pillHidden && (
        <button
          type="button"
          className="upgrades-toggle fixed bottom-4 right-4 z-10 cursor-pointer rounded-full border-none bg-accent px-5 py-3 text-base font-bold tracking-wide text-[#2a1a0c] shadow-[0_6px_16px_rgba(0,0,0,0.45)] md:hidden focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
          aria-expanded={mobileOpen}
          aria-controls={PANEL_ID}
          onClick={toggleMobile}
        >
          Shop
        </button>
      )}
      <aside
        id={PANEL_ID}
        role="region"
        aria-label="Shop"
        className={cn(
          PANEL_BASE,
          mobileOpen && "open",
          !desktopExpanded && "panel--collapsed",
        )}
      >
        <div className="panel-header relative">
          <h2 className="m-0 mb-3 text-[1.25rem] uppercase tracking-[0.05em] text-accent md:m-0">
            Shop
          </h2>
          <span className="panel-chevron" aria-hidden="true">
            ▾
          </span>
          <button
            type="button"
            className="panel-header-btn"
            aria-label={desktopExpanded ? "Hide upgrades" : "Show upgrades"}
            onClick={onDesktopToggle}
          />
          {mobileOpen && (
            <button
              type="button"
              className="panel-close"
              aria-label="Close shop"
              onClick={toggleMobile}
            >
              ✕
            </button>
          )}
        </div>
        <div className="panel-body-wrap">
          <div className="panel-body">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {UPGRADES.map((u) => {
                const entry = list[u.key] ?? { owned: 0, cost: u.baseCost };
                return (
                  <UpgradeRow
                    key={u.key}
                    testId={`upgrade-row-${u.key}`}
                    emoji={u.emoji}
                    name={u.name}
                    cost={entry.cost}
                    cps={u.cps}
                    clickPower={u.clickPower}
                    owned={entry.owned}
                    disabled={count < entry.cost}
                    onClick={() => void buy({ serverCode, playerId, key: u.key })}
                  />
                );
              })}
            </ul>
          </div>
        </div>
      </aside>
    </>
  );
}
