import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { SPECIALS, UPGRADES } from "../../convex/upgrades/config";
import { PERKS, type PerkKey } from "../../convex/perks/config";
import { usePlayerId } from "../hooks/usePlayerId";
import { LootboxModal } from "./LootboxModal";

const PANEL_ID = "upgrades-panel";

type Props = {
  desktopExpanded?: boolean;
  onDesktopToggle?: () => void;
  mobileOpen?: boolean;
  mobileAnyOpen?: boolean;
  onMobileToggle?: () => void;
};

type RolledPerk = {
  key: string;
  name: string;
  emoji: string;
  target: string;
  multiplier: number;
};

export function UpgradesPanel({
  desktopExpanded = true,
  onDesktopToggle,
  mobileOpen: mobileOpenProp,
  mobileAnyOpen,
  onMobileToggle,
}: Props = {}) {
  const playerId = usePlayerId();
  const counter = useQuery(api.counter.get);
  const list = useQuery(api.upgrades.list);
  const perksList = useQuery(api.perks.list);
  const lootboxInfo = useQuery(api.perks.lootboxCost);
  const buy = useMutation(api.upgrades.buy);
  const openLootbox = useMutation(api.perks.openLootbox);
  const [internalOpen, setInternalOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [rolled, setRolled] = useState<RolledPerk | null>(null);
  const mobileOpen = mobileOpenProp ?? internalOpen;
  const toggleMobile = onMobileToggle ?? (() => setInternalOpen((v) => !v));
  const pillHidden = !!mobileAnyOpen;

  if (counter === undefined || list === undefined) {
    return (
      <div className="upgrades-panel" id={PANEL_ID} role="region" aria-label="Shop">
        Loading...
      </div>
    );
  }
  const count = counter?.count ?? 0;
  const lootbox = SPECIALS.find((s) => s.key === "lootbox")!;
  const lootboxCost = lootboxInfo?.cost ?? lootbox.baseCost;
  const lootboxDisabled = count < lootboxCost || opening;

  const handleOpenLootbox = async () => {
    if (lootboxDisabled) return;
    setOpening(true);
    try {
      const result = (await openLootbox({ playerId })) as RolledPerk;
      setRolled(result);
    } catch {
      // swallow — error state could be displayed later
    } finally {
      setOpening(false);
    }
  };

  const ownedPerks = perksList
    ? PERKS.filter((p) => (perksList[p.key as PerkKey]?.owned ?? 0) > 0)
    : [];

  return (
    <>
      {!pillHidden && (
        <button
          type="button"
          className="upgrades-toggle"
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
        className={`upgrades-panel ${mobileOpen ? "open" : ""} ${desktopExpanded ? "" : "panel--collapsed"}`}
      >
        <div className="panel-header">
          <h2 className="upgrades-title">Shop</h2>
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
            <ul className="upgrade-list">
              {UPGRADES.map((u) => {
                const entry = list[u.key] ?? { owned: 0, cost: u.baseCost };
                const disabled = count < entry.cost;
                return (
                  <li key={u.key}>
                    <button
                      type="button"
                      className="upgrade-row"
                      data-testid={`upgrade-row-${u.key}`}
                      disabled={disabled}
                      onClick={() => {
                        void buy({ key: u.key });
                      }}
                    >
                      <span className="upgrade-emoji" aria-hidden="true">
                        {u.emoji}
                      </span>
                      <span className="upgrade-info">
                        <span className="upgrade-name">{u.name}</span>
                        <span className="upgrade-meta">
                          <span className="upgrade-cost">{entry.cost}</span>
                          <span className="upgrade-cps">
                            {u.clickPower > 0
                              ? `+${u.clickPower}/click`
                              : `${u.cps}/s`}
                          </span>
                        </span>
                      </span>
                      <span className="upgrade-owned">
                        owned: {entry.owned}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <hr className="shop-divider" />
            <ul className="upgrade-list">
              <li key="lootbox">
                <button
                  type="button"
                  className="upgrade-row"
                  data-testid="special-row-lootbox"
                  disabled={lootboxDisabled}
                  onClick={() => void handleOpenLootbox()}
                >
                  <span className="upgrade-emoji" aria-hidden="true">
                    {lootbox.emoji}
                  </span>
                  <span className="upgrade-info">
                    <span className="upgrade-name">{lootbox.name}</span>
                    <span className="upgrade-meta">
                      <span className="upgrade-cost">{lootboxCost}</span>
                      <span className="upgrade-cps">random perk</span>
                    </span>
                  </span>
                  <span className="upgrade-owned">
                    opened: {lootboxInfo?.owned ?? 0}
                  </span>
                </button>
              </li>
            </ul>
            {ownedPerks.length > 0 && (
              <section
                className="perks-collected"
                data-testid="perks-collected"
                aria-label="Collected perks"
              >
                <h3 className="perks-collected-title">Perks</h3>
                <ul className="perks-list">
                  {ownedPerks.map((p) => {
                    const owned = perksList![p.key as PerkKey].owned;
                    return (
                      <li
                        key={p.key}
                        className={`perk-chip${p.multiplier < 1 ? " perk-chip--unlucky" : ""}`}
                        data-testid={`perk-chip-${p.key}`}
                      >
                        <span className="perk-emoji" aria-hidden="true">
                          {p.emoji}
                        </span>
                        <span className="perk-name">{p.name}</span>
                        <span className="perk-count">×{owned}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>
      </aside>
      {rolled && (
        <LootboxModal perk={rolled} onClose={() => setRolled(null)} />
      )}
    </>
  );
}
