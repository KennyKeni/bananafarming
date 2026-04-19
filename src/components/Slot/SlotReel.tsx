import { cn } from "../../lib/cn";

type Props = {
  items: string[];
  spinning: boolean;
  durationMs: number;
  testId?: string;
  className?: string;
  itemClassName?: string;
  stripKey?: string | number;
};

export function SlotReel({
  items,
  spinning,
  durationMs,
  testId,
  className,
  itemClassName,
  stripKey,
}: Props) {
  const finalIndex = items.length - 1;
  const style = spinning
    ? ({
        "--spin-end": `calc(${-finalIndex} * var(--reel-height))`,
        "--spin-duration": `${durationMs}ms`,
      } as React.CSSProperties)
    : undefined;
  return (
    <div
      className={cn(
        "slot-reel relative overflow-hidden rounded-lg border border-accent/25 bg-[rgba(196,141,58,0.18)]",
        "h-[var(--reel-height)]",
        "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-[1] before:h-3 before:bg-gradient-to-b before:from-[rgba(42,26,12,0.9)] before:to-[rgba(42,26,12,0)] before:content-['']",
        "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-[1] after:h-3 after:bg-gradient-to-t after:from-[rgba(42,26,12,0.9)] after:to-[rgba(42,26,12,0)] after:content-['']",
        className,
      )}
      data-testid={testId}
    >
      <div
        key={stripKey}
        className={cn(
          "slot-strip flex translate-y-0 flex-col",
          spinning && "slot-strip--spinning animate-slot-scroll",
        )}
        style={style}
      >
        {items.map((item, i) => (
          <div
            key={i}
            className={cn(
              "slot-strip-item flex h-[var(--reel-height)] items-center justify-center whitespace-nowrap px-1 font-bold text-accent tabular-nums text-[clamp(1rem,3.5vw,1.2rem)]",
              itemClassName,
            )}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}
