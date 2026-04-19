type Props = {
  src: string;
  left: number;
  duration: number;
  spin: number;
  drift: number;
  onAnimationEnd: () => void;
};

export function Banana({ src, left, duration, spin, drift, onAnimationEnd }: Props) {
  return (
    <img
      data-testid="falling-banana"
      className="falling-banana pointer-events-none absolute -top-[15vh] h-[52px] w-[52px] object-contain opacity-[0.78] will-change-transform animate-banana-fall md:h-[68px] md:w-[68px]"
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onAnimationEnd={onAnimationEnd}
      style={
        {
          left: `${left}vw`,
          animationDuration: `${duration}ms`,
          filter: "drop-shadow(0 4px 6px rgba(0, 0, 0, 0.35))",
          "--spin-start": `${spin}deg`,
          "--drift": `${drift}px`,
        } as React.CSSProperties
      }
    />
  );
}
