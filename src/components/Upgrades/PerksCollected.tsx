import {
  TARGET_EMOJIS,
  type PerkTarget,
} from "../../../convex/perks/config";
import { cn } from "../../lib/cn";

const TARGET_LABELS: Record<PerkTarget, string> = {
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
  targets: readonly PerkTarget[];
  multipliers: Record<PerkTarget, number>;
};

export function PerksCollected({ targets, multipliers }: Props) {
  if (targets.length === 0) return null;
  return (
    <section
      className="mt-[0.85rem] border-t border-dashed border-accent/30 pt-3"
      data-testid="perks-collected"
      aria-label="Active perk multipliers"
    >
      <h3 className="m-0 mb-2 text-[0.95rem] uppercase tracking-[0.05em] text-accent">
        Perks
      </h3>
      <ul className="m-0 flex list-none flex-wrap gap-[0.4rem] p-0">
        {targets.map((t) => {
          const mul = multipliers[t];
          const unlucky = mul < 1;
          return (
            <li
              key={t}
              className={cn(
                "inline-flex items-center gap-[0.35rem] rounded-full px-[0.55rem] py-[0.3rem] text-[0.82rem] text-fg tabular-nums",
                unlucky
                  ? "perk-chip--unlucky border border-[rgba(255,120,120,0.35)] bg-[rgba(180,60,60,0.18)]"
                  : "border border-accent/25 bg-[rgba(196,141,58,0.18)]",
              )}
              data-testid={`perk-chip-${t}`}
            >
              <span className="text-base leading-none" aria-hidden="true">
                {TARGET_EMOJIS[t]}
              </span>
              <span
                className={cn(
                  "font-semibold",
                  unlucky ? "text-[#ff9a8a]" : "text-accent",
                )}
              >
                {TARGET_LABELS[t]}
              </span>
              <span className="font-bold text-muted">{formatMul(mul)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
