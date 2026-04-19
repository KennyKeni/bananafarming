import { useMemo } from "react";
import { REEL_DURATIONS_MS, SlotReel, buildStrip } from "../Slot";

const CHANCE_POOL = ["+1%", "−1%"];
const MULT_POOL = ["+1", "−1"];

function fmtChance(v: number): string {
  const pct = Math.round(v * 100);
  const sign = pct >= 0 ? "+" : "−";
  return `${sign}${Math.abs(pct)}%`;
}

function fmtMult(v: number): string {
  const sign = v >= 0 ? "+" : "−";
  return `${sign}${Math.abs(v)}`;
}

type Props = {
  chance: number;
  mult: number;
  spinning: boolean;
  spinKey: number;
};

export function CritboxReels({ chance, mult, spinning, spinKey }: Props) {
  const chanceStrip = useMemo(() => {
    const finalItem = fmtChance(chance);
    if (!spinning) return [finalItem];
    return buildStrip(CHANCE_POOL, finalItem);
  }, [chance, spinning]);

  const multStrip = useMemo(() => {
    const finalItem = fmtMult(mult);
    if (!spinning) return [finalItem];
    return buildStrip(MULT_POOL, finalItem);
  }, [mult, spinning]);

  return (
    <div
      className="mx-auto mb-3 flex w-fit items-center justify-center gap-2 rounded-xl border border-accent/20 bg-black/35 p-2 [--reel-height:3.5rem]"
      aria-live="polite"
    >
      <SlotReel
        items={chanceStrip}
        spinning={spinning}
        durationMs={REEL_DURATIONS_MS[0]}
        testId="critbox-reel-chance"
        className="lootbox-reel lootbox-reel--chance w-[5rem] flex-none"
        itemClassName="text-[1.15rem] font-bold text-accent"
        stripKey={`c-${spinKey}`}
      />
      <span
        className="lootbox-x flex h-14 w-6 flex-none select-none items-center justify-center text-[1.3rem] font-bold leading-none text-muted"
        aria-hidden="true"
      >
        +
      </span>
      <SlotReel
        items={multStrip}
        spinning={spinning}
        durationMs={REEL_DURATIONS_MS[2]}
        testId="critbox-reel-mult"
        className="lootbox-reel lootbox-reel--mul w-[5rem] flex-none"
        itemClassName="text-[1.15rem] font-bold text-accent"
        stripKey={`m-${spinKey}`}
      />
    </div>
  );
}
