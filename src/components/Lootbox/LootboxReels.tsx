import { useMemo } from "react";
import {
  MULTIPLIERS,
  TARGETS,
  TARGET_EMOJIS,
  type PerkTarget,
} from "../../../convex/perks/config";
import { REEL_DURATIONS_MS, SlotReel, buildStrip } from "../Slot";

function formatMul(m: number): string {
  const rounded = Math.round(m * 100) / 100;
  return `${rounded}×`;
}

type Props = {
  target: PerkTarget;
  multiplier: number;
  spinning: boolean;
  spinKey: number;
};

export function LootboxReels({ target, multiplier, spinning, spinKey }: Props) {
  const targetStrip = useMemo(() => {
    const finalItem = TARGET_EMOJIS[target];
    if (!spinning) return [finalItem];
    const pool = TARGETS.map((t) => TARGET_EMOJIS[t]);
    return buildStrip(pool, finalItem);
  }, [target, spinning]);

  const multiplierStrip = useMemo(() => {
    const finalItem = formatMul(multiplier);
    if (!spinning) return [finalItem];
    const pool = MULTIPLIERS.map((m) => formatMul(m));
    return buildStrip(pool, finalItem);
  }, [multiplier, spinning]);

  return (
    <div
      className="mx-auto mb-3 flex w-fit items-center justify-center gap-2 rounded-xl border border-accent/20 bg-black/35 p-2 [--reel-height:3.5rem]"
      aria-live="polite"
    >
      <SlotReel
        items={targetStrip}
        spinning={spinning}
        durationMs={REEL_DURATIONS_MS[0]}
        testId="lootbox-reel-target"
        className="lootbox-reel lootbox-reel--target w-[4.5rem] flex-none"
        itemClassName="text-[2rem]"
        stripKey={`t-${spinKey}`}
      />
      <span
        className="lootbox-x flex h-14 w-6 flex-none select-none items-center justify-center text-[1.6rem] font-bold leading-none text-muted"
        aria-hidden="true"
      >
        ×
      </span>
      <SlotReel
        items={multiplierStrip}
        spinning={spinning}
        durationMs={REEL_DURATIONS_MS[2]}
        testId="lootbox-reel-multiplier"
        className="lootbox-reel lootbox-reel--mul w-[4.5rem] flex-none"
        itemClassName="text-[1.1rem] font-bold text-accent"
        stripKey={`m-${spinKey}`}
      />
    </div>
  );
}
