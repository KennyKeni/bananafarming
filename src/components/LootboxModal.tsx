import { useEffect, useMemo, useState } from "react";
import {
  MULTIPLIERS,
  TARGETS,
  TARGET_EMOJIS,
  type PerkTarget,
} from "../../convex/perks/config";
import {
  LONGEST_SPIN_MS,
  REEL_DURATIONS_MS,
  buildStrip,
} from "./slotUtils";

type RolledLoot = {
  target: PerkTarget;
  multiplier: number;
};

type Props = {
  roll: RolledLoot;
  onClose: () => void;
};

const TARGET_NAMES: Record<PerkTarget, string> = {
  cursor: "Cursor",
  grandma: "Grandma",
  farm: "Farm",
  mine: "Mine",
  click: "Click",
  gstack: "Gstack",
};

function formatMul(m: number): string {
  const rounded = Math.round(m * 100) / 100;
  return `${rounded}×`;
}

export function LootboxModal({ roll, onClose }: Props) {
  const [revealed, setRevealed] = useState(false);

  const targetStrip = useMemo(() => {
    const pool = TARGETS.map((t) => TARGET_EMOJIS[t]);
    return buildStrip(pool, TARGET_EMOJIS[roll.target]);
  }, [roll.target]);

  const multiplierStrip = useMemo(() => {
    const pool = MULTIPLIERS.map((m) => formatMul(m));
    return buildStrip(pool, formatMul(roll.multiplier));
  }, [roll.multiplier]);

  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), LONGEST_SPIN_MS + 50);
    return () => clearTimeout(t);
  }, [roll.target, roll.multiplier]);

  const targetFinalIdx = targetStrip.length - 1;
  const mulFinalIdx = multiplierStrip.length - 1;
  const targetStyle = !revealed
    ? ({
        "--spin-end": `calc(${-targetFinalIdx} * var(--reel-height))`,
        "--spin-duration": `${REEL_DURATIONS_MS[0]}ms`,
      } as React.CSSProperties)
    : undefined;
  const mulStyle = !revealed
    ? ({
        "--spin-end": `calc(${-mulFinalIdx} * var(--reel-height))`,
        "--spin-duration": `${REEL_DURATIONS_MS[2]}ms`,
      } as React.CSSProperties)
    : undefined;

  const isNerf = roll.multiplier < 1;
  const headline = revealed
    ? isNerf
      ? "Oof."
      : roll.multiplier >= 5
        ? "JACKPOT!"
        : "Nice!"
    : "Rolling…";

  return (
    <div
      className="slot-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Lootbox reveal"
    >
      <div className="slot-card lootbox-card">
        <h2 className="slot-title">{headline}</h2>
        <div className="slot-reels lootbox-reels" aria-live="polite">
          <div className="slot-reel lootbox-reel" data-testid="lootbox-reel-target">
            <div
              className={`slot-strip${!revealed ? " slot-strip--spinning" : ""}`}
              style={targetStyle}
            >
              {targetStrip.map((emoji, i) => (
                <div className="slot-strip-item" key={i}>
                  {emoji}
                </div>
              ))}
            </div>
          </div>
          <div
            className="slot-reel lootbox-reel lootbox-reel--sep"
            aria-hidden="true"
          >
            <div className="slot-strip">
              <div className="slot-strip-item">×</div>
            </div>
          </div>
          <div
            className="slot-reel lootbox-reel lootbox-reel--mul"
            data-testid="lootbox-reel-multiplier"
          >
            <div
              className={`slot-strip${!revealed ? " slot-strip--spinning" : ""}`}
              style={mulStyle}
            >
              {multiplierStrip.map((label, i) => (
                <div className="slot-strip-item" key={i}>
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
        <p
          className={`lootbox-result${isNerf ? " lootbox-result--unlucky" : ""}`}
          data-testid="lootbox-result"
        >
          <span className="lootbox-result-name">{TARGET_NAMES[roll.target]}</span>
          <span className="lootbox-result-mult">{formatMul(roll.multiplier)}</span>
        </p>
        <div className="slot-actions">
          <button
            type="button"
            className="slot-btn slot-btn--primary"
            onClick={onClose}
            disabled={!revealed}
          >
            {revealed ? (isNerf ? "Ouch, close" : "Nice!") : "Spinning…"}
          </button>
        </div>
      </div>
    </div>
  );
}
