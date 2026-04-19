import { formatNumber } from "../../format";

const ROW_BASE =
  "upgrade-row grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[0.6rem] border border-accent/20 bg-[rgba(196,141,58,0.15)] px-[0.9rem] py-[0.7rem] text-left font-[inherit] text-fg transition-[transform,background,border-color] duration-[80ms] ease-out enabled:hover:border-accent/50 enabled:hover:bg-[rgba(196,141,58,0.3)] enabled:active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-3 focus-visible:outline-accent focus-visible:outline-offset-2";

type Props = {
  emoji: string;
  name: string;
  cost: number;
  disabled: boolean;
  onClick: () => void;
  testId?: string;
  summary?: string;
};

export function LootboxRow({
  emoji,
  name,
  cost,
  disabled,
  onClick,
  testId = "special-row-lootbox",
  summary = "random 0.25×–4× to one tier",
}: Props) {
  return (
    <li>
      <button
        type="button"
        className={ROW_BASE}
        data-testid={testId}
        disabled={disabled}
        onClick={onClick}
      >
        <span className="text-[1.8rem] leading-none" aria-hidden="true">
          {emoji}
        </span>
        <span className="flex min-w-0 flex-col gap-[0.15rem]">
          <span className="font-bold text-accent">{name}</span>
          <span className="flex gap-3 text-[0.9rem] text-muted tabular-nums">
            <span className="whitespace-nowrap before:content-['🍌_']">
              {formatNumber(cost)}
            </span>
            <span>{summary}</span>
          </span>
        </span>
      </button>
    </li>
  );
}
