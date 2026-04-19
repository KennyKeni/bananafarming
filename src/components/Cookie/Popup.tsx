type Props = {
  x: number;
  y: number;
  label: string;
  color?: string;
};

export function Popup({ x, y, label, color }: Props) {
  return (
    <span
      className="popup pointer-events-none absolute left-1/2 top-1/2 z-[2] text-[clamp(1.6rem,3.2vw,2.4rem)] font-bold text-accent will-change-[transform,opacity] animate-popup-float"
      style={
        {
          textShadow: "0 2px 0 rgba(0, 0, 0, 0.5)",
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
