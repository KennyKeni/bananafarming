import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { SlotReel } from "./SlotReel";
import { REEL_DURATIONS_MS } from "./slotUtils";
import { useSlotSpin } from "./useSlotSpin";

type Props = {
  playerId: string;
  serverCode: string;
  onDone: () => void;
};

const BTN_BASE =
  "slot-btn min-w-36 cursor-pointer appearance-none rounded-full border-none px-6 py-[0.8rem] text-base font-bold tracking-wide transition-[transform,background] duration-[80ms] ease-out disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]";
const BTN_GHOST =
  "slot-btn--ghost border border-accent/40 bg-accent/15 text-accent enabled:hover:bg-accent/25";
const BTN_PRIMARY =
  "slot-btn--primary bg-accent text-[#2a1a0c] shadow-[0_6px_16px_rgba(0,0,0,0.45)] enabled:hover:-translate-y-px enabled:active:translate-y-px";

export function SlotMachine({ playerId, serverCode, onDone }: Props) {
  const claim = useMutation(api.players.claim);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    adjFinal,
    aniFinal,
    numFinal,
    adjStrip,
    aniStrip,
    numStrip,
    spinId,
    spinning,
    spin,
  } = useSlotSpin();

  const name = `${adjFinal}${aniFinal}${numFinal}`;
  const busy = spinning || submitting;

  const lockIn = async () => {
    if (busy) return;
    setSubmitting(true);
    setError(null);
    try {
      await claim({ playerId, serverCode, name });
      onDone();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not claim name";
      setError(message);
      setSubmitting(false);
    }
  };

  return (
    <div
      className="slot-overlay fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(10,6,2,0.75)] p-4 backdrop-blur-sm animate-slot-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Pick your farmer name"
    >
      <div className="slot-card w-full max-w-[460px] rounded-[1.25rem] border border-accent/40 bg-gradient-to-b from-[rgba(54,34,14,0.98)] to-[rgba(42,26,12,0.98)] p-7 px-5 text-center text-fg shadow-[0_24px_48px_rgba(0,0,0,0.6),0_0_0_4px_rgba(243,179,74,0.08)]">
        <h2 className="m-0 mb-1 text-[1.5rem] tracking-wide text-accent">
          Spin for your farmer name
        </h2>
        <p className="m-0 mb-5 text-[0.95rem] text-muted">
          Roll the reels. Lock in when you find a name you like.
        </p>
        <div
          className="slot-reels mb-3 grid grid-cols-[2fr_2fr_1fr] gap-2 rounded-xl border border-accent/20 bg-black/35 p-2 [--reel-height:3rem]"
          aria-live="polite"
        >
          <SlotReel
            items={adjStrip}
            spinning={spinning}
            durationMs={REEL_DURATIONS_MS[0]}
            testId="reel-adj"
            stripKey={`${spinId}-adj`}
          />
          <SlotReel
            items={aniStrip}
            spinning={spinning}
            durationMs={REEL_DURATIONS_MS[1]}
            testId="reel-ani"
            stripKey={`${spinId}-ani`}
          />
          <SlotReel
            items={numStrip}
            spinning={spinning}
            durationMs={REEL_DURATIONS_MS[2]}
            testId="reel-num"
            className="slot-reel--num"
            itemClassName="text-[1.4rem]"
            stripKey={`${spinId}-num`}
          />
        </div>
        <p
          className="m-0 mb-4 text-[1.1rem] tracking-wide text-muted tabular-nums"
          data-testid="slot-name"
        >
          {name}
        </p>
        {error && <p className="m-0 mb-3 text-[0.9rem] text-[#ff9a8a]">{error}</p>}
        <div className="flex justify-center gap-3">
          <button
            type="button"
            className={`${BTN_BASE} ${BTN_GHOST}`}
            onClick={spin}
            disabled={busy}
          >
            {spinning ? "Spinning…" : "Spin"}
          </button>
          <button
            type="button"
            className={`${BTN_BASE} ${BTN_PRIMARY}`}
            onClick={lockIn}
            disabled={busy}
          >
            {submitting ? "Locking in…" : "Lock in"}
          </button>
        </div>
      </div>
    </div>
  );
}
