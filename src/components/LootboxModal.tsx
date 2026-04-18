import { useEffect, useMemo, useState } from "react";
import { PERKS } from "../../convex/perks/config";
import {
  LONGEST_SPIN_MS,
  REEL_DURATIONS_MS,
  buildStrip,
} from "./slotUtils";

type RolledPerk = {
  key: string;
  name: string;
  emoji: string;
  target: string;
  multiplier: number;
};

type Props = {
  perk: RolledPerk;
  onClose: () => void;
};

export function LootboxModal({ perk, onClose }: Props) {
  const [revealed, setRevealed] = useState(false);

  const strip = useMemo(() => {
    const pool = PERKS.map((p) => p.emoji);
    return buildStrip(pool, perk.emoji);
  }, [perk.emoji]);

  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), LONGEST_SPIN_MS + 50);
    return () => clearTimeout(t);
  }, [perk.key]);

  const finalIndex = strip.length - 1;
  const style = !revealed
    ? ({
        "--spin-end": `calc(${-finalIndex} * var(--reel-height))`,
        "--spin-duration": `${REEL_DURATIONS_MS[2]}ms`,
      } as React.CSSProperties)
    : undefined;

  const multiplierLabel = `${perk.multiplier}×`;

  return (
    <div
      className="slot-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Lootbox reveal"
    >
      <div className="slot-card lootbox-card">
        <h2 className="slot-title">
          {revealed ? "You got…" : "Opening lootbox…"}
        </h2>
        <div className="slot-reels" aria-live="polite">
          <div className="slot-reel lootbox-reel">
            <div
              className={`slot-strip${!revealed ? " slot-strip--spinning" : ""}`}
              style={style}
            >
              {strip.map((emoji, i) => (
                <div className="slot-strip-item" key={i}>
                  {emoji}
                </div>
              ))}
            </div>
          </div>
        </div>
        <p
          className={`lootbox-result${perk.multiplier < 1 ? " lootbox-result--unlucky" : ""}`}
          data-testid="lootbox-result"
        >
          <span className="lootbox-result-name">{perk.name}</span>
          <span className="lootbox-result-mult">{multiplierLabel}</span>
        </p>
        <div className="slot-actions">
          <button
            type="button"
            className="slot-btn slot-btn--primary"
            onClick={onClose}
            disabled={!revealed}
          >
            {revealed
              ? perk.multiplier >= 1
                ? "Nice!"
                : "Ouch, close"
              : "Spinning…"}
          </button>
        </div>
      </div>
    </div>
  );
}
