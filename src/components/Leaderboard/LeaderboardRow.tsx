import { cn } from "../../lib/cn";
import { formatNumber } from "../../format";

type Props = {
  playerId: string;
  name: string | undefined;
  clickBananas: number;
  rank: number;
  isYou: boolean;
};

export function LeaderboardRow({
  playerId,
  name,
  clickBananas,
  rank,
  isYou,
}: Props) {
  return (
    <li
      data-testid={`leaderboard-row-${playerId}`}
      className={cn(
        "grid items-center gap-[0.6rem] rounded-lg px-3 py-2 text-[0.95rem] tabular-nums",
        "grid-cols-[auto_1fr_auto]",
        isYou
          ? "leaderboard-row--you bg-accent/25 border border-accent/60"
          : "bg-[rgba(196,141,58,0.12)] border border-accent/20",
      )}
    >
      <span className="min-w-10 font-bold text-muted">#{rank}</span>
      <span className="overflow-hidden truncate font-semibold text-fg">
        {name ?? <em className="italic text-muted">unnamed</em>}
      </span>
      <span className="font-bold text-accent before:content-['🍌_']">
        {formatNumber(clickBananas)}
      </span>
    </li>
  );
}
