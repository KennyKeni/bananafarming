import { cn } from "../../lib/cn";
import type { PerkTarget } from "../../../convex/perks/config";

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

type Props = {
  target: PerkTarget;
  multiplier: number;
};

export function LootboxResult({ target, multiplier }: Props) {
  const isNerf = multiplier < 1;
  return (
    <p
      className="mt-[0.85rem] mb-4 flex flex-col items-center gap-[0.15rem]"
      data-testid="lootbox-result"
    >
      <span
        className={cn(
          "text-[1.1rem] font-bold",
          isNerf ? "text-[#ff9a8a]" : "text-accent",
        )}
      >
        {TARGET_NAMES[target]}
      </span>
      <span className="text-base text-muted tabular-nums">
        {formatMul(multiplier)}
      </span>
    </p>
  );
}
