import { formatNumber } from "../../format";

type Props = {
  rank: number | null;
  name: string | null;
  clickBananas: number;
};

export function YouRow({ rank, name, clickBananas }: Props) {
  return (
    <div
      data-testid="leaderboard-you"
      className="mt-2 grid grid-cols-[auto_auto_1fr_auto] items-center gap-2 rounded-lg border border-accent/50 bg-accent/20 px-3 py-2 tabular-nums"
    >
      <span className="font-bold text-muted">…</span>
      <span className="min-w-10 font-bold text-muted">
        {rank === null ? "—" : `#${rank}`}
      </span>
      <span className="overflow-hidden truncate font-semibold text-fg">
        {name ?? <em className="italic text-muted">unnamed</em>}
      </span>
      <span className="font-bold text-accent before:content-['🍌_']">
        {formatNumber(clickBananas)}
      </span>
    </div>
  );
}
