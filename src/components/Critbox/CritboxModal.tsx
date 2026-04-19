import { CritboxReels } from "./CritboxReels";
import { LootboxActions } from "../Lootbox/LootboxActions";
import { useSpinReveal } from "../Lootbox/useSpinReveal";
import { cn } from "../../lib/cn";

type RolledCrit = {
  chance: number;
  mult: number;
};

type Props = {
  roll: RolledCrit;
  onClose: () => void;
  onSpinAgain?: () => void;
  canSpinAgain?: boolean;
};

function fmtChance(v: number): string {
  const pct = Math.round(v * 100);
  const sign = pct >= 0 ? "+" : "−";
  return `${sign}${Math.abs(pct)}%`;
}

function fmtMult(v: number): string {
  const sign = v >= 0 ? "+" : "−";
  return `${sign}${Math.abs(v)}`;
}

export function CritboxModal({
  roll,
  onClose,
  onSpinAgain,
  canSpinAgain,
}: Props) {
  const { revealed, spinKey } = useSpinReveal([roll.chance, roll.mult]);
  const bothPositive = roll.chance > 0 && roll.mult > 0;
  const bothNegative = roll.chance < 0 && roll.mult < 0;
  const headline = revealed
    ? bothPositive
      ? "JACKPOT!"
      : bothNegative
        ? "Oof."
        : "Mixed bag."
    : "Rolling…";

  return (
    <div
      className="slot-overlay fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(10,6,2,0.75)] p-4 backdrop-blur-sm animate-slot-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Critbox reveal"
    >
      <div className="lootbox-card w-full max-w-[380px] rounded-[1.25rem] border border-accent/40 bg-gradient-to-b from-[rgba(54,34,14,0.98)] to-[rgba(42,26,12,0.98)] p-7 px-5 text-center text-fg shadow-[0_24px_48px_rgba(0,0,0,0.6),0_0_0_4px_rgba(243,179,74,0.08)]">
        <h2 className="m-0 mb-1 text-[1.5rem] tracking-wide text-accent">
          {headline}
        </h2>
        <CritboxReels
          chance={roll.chance}
          mult={roll.mult}
          spinning={!revealed}
          spinKey={spinKey}
        />
        <p
          className="mt-[0.85rem] mb-4 flex flex-col items-center gap-[0.15rem]"
          data-testid="critbox-result"
        >
          <span
            className={cn(
              "text-[1.1rem] font-bold",
              roll.chance < 0 ? "text-[#ff9a8a]" : "text-accent",
            )}
          >
            Crit chance {fmtChance(roll.chance)}
          </span>
          <span
            className={cn(
              "text-[1.1rem] font-bold",
              roll.mult < 0 ? "text-[#ff9a8a]" : "text-accent",
            )}
          >
            Crit multiplier {fmtMult(roll.mult)}
          </span>
        </p>
        <LootboxActions
          revealed={revealed}
          onClose={onClose}
          onSpinAgain={onSpinAgain}
          canSpinAgain={canSpinAgain}
        />
      </div>
    </div>
  );
}
