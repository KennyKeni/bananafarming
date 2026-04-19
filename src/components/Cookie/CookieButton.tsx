import farmImg from "../../assets/banana-farm.webp";
import { cn } from "../../lib/cn";

type Props = {
  pulsing: boolean;
  onClick: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
};

export function CookieButton({ pulsing, onClick, onKeyDown }: Props) {
  return (
    <button
      type="button"
      className={cn(
        "cookie",
        pulsing && "cookie--pulse animate-cookie-pulse",
        "relative flex h-[clamp(200px,38vw,320px)] w-[clamp(200px,38vw,320px)] cursor-pointer items-center justify-center border-none bg-transparent p-0 select-none",
        "transition-[transform,filter] duration-[80ms] ease-out",
        "hover:-translate-y-[3px] hover:scale-[1.02]",
        "active:translate-y-[2px] active:scale-[0.95]",
        "focus-visible:outline-3 focus-visible:outline-accent focus-visible:outline-offset-[6px] focus-visible:rounded-2xl",
      )}
      style={{ filter: "drop-shadow(0 18px 24px rgba(0, 0, 0, 0.45))" }}
      aria-label="banana farm"
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <img
        src={farmImg}
        alt=""
        draggable={false}
        className="pointer-events-none h-full w-full object-contain select-none [-webkit-user-drag:none]"
      />
    </button>
  );
}
