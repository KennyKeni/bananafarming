import type { PopupVariant } from "./useClickPopups";

type Props = {
  x: number;
  y: number;
  label: string;
  color?: string;
  variant?: PopupVariant;
};

export function Popup({ x, y, label, color, variant }: Props) {
  const isCrit = variant === "crit";
  const base =
    "popup pointer-events-none absolute left-1/2 top-1/2 z-[2] font-bold will-change-[transform,opacity] animate-popup-float";
  const sizeColor = isCrit
    ? "popup--crit text-[clamp(2.2rem,5vw,3.6rem)]"
    : "text-[clamp(1.6rem,3.2vw,2.4rem)] text-accent";
  return (
    <span
      className={`${base} ${sizeColor}`}
      style={
        {
          textShadow: isCrit
            ? "0 2px 0 rgba(0, 0, 0, 0.6), 0 0 12px rgba(255, 215, 0, 0.7)"
            : "0 2px 0 rgba(0, 0, 0, 0.5)",
          "--popup-x": `${x}px`,
          "--popup-y": `${y}px`,
          ...(color ? { color } : {}),
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      {label}
    </span>
  );
}
