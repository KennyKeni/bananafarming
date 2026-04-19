import type { PerkTarget } from "../../../convex/perks/config";
import { LootboxReels } from "./LootboxReels";
import { LootboxResult } from "./LootboxResult";
import { LootboxActions } from "./LootboxActions";
import { useSpinReveal } from "./useSpinReveal";

type RolledLoot = {
  target: PerkTarget;
  multiplier: number;
};

type Props = {
  roll: RolledLoot;
  onClose: () => void;
  onSpinAgain?: () => void;
  canSpinAgain?: boolean;
};

export function LootboxModal({
  roll,
  onClose,
  onSpinAgain,
  canSpinAgain,
}: Props) {
  const { revealed, spinKey } = useSpinReveal([roll.target, roll.multiplier]);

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
      className="slot-overlay fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(10,6,2,0.75)] p-4 backdrop-blur-sm animate-slot-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Lootbox reveal"
    >
      <div className="lootbox-card w-full max-w-[380px] rounded-[1.25rem] border border-accent/40 bg-gradient-to-b from-[rgba(54,34,14,0.98)] to-[rgba(42,26,12,0.98)] p-7 px-5 text-center text-fg shadow-[0_24px_48px_rgba(0,0,0,0.6),0_0_0_4px_rgba(243,179,74,0.08)]">
        <h2 className="m-0 mb-1 text-[1.5rem] tracking-wide text-accent">
          {headline}
        </h2>
        <LootboxReels
          target={roll.target}
          multiplier={roll.multiplier}
          spinning={!revealed}
          spinKey={spinKey}
        />
        <LootboxResult target={roll.target} multiplier={roll.multiplier} />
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
