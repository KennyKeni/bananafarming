const BTN_BASE =
  "slot-btn min-w-36 cursor-pointer appearance-none rounded-full border-none px-6 py-[0.8rem] text-base font-bold tracking-wide transition-[transform,background] duration-[80ms] ease-out disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]";
const BTN_GHOST =
  "slot-btn--ghost border border-accent/40 bg-accent/15 text-accent enabled:hover:bg-accent/25";
const BTN_PRIMARY =
  "slot-btn--primary bg-accent text-[#2a1a0c] shadow-[0_6px_16px_rgba(0,0,0,0.45)] enabled:hover:-translate-y-px enabled:active:translate-y-px";

type Props = {
  revealed: boolean;
  onClose: () => void;
  onSpinAgain?: () => void;
  canSpinAgain?: boolean;
};

export function LootboxActions({
  revealed,
  onClose,
  onSpinAgain,
  canSpinAgain,
}: Props) {
  return (
    <div className="flex justify-center gap-3">
      <button
        type="button"
        className={`${BTN_BASE} ${BTN_GHOST}`}
        onClick={onClose}
        disabled={!revealed}
      >
        Close
      </button>
      {onSpinAgain && (
        <button
          type="button"
          className={`${BTN_BASE} ${BTN_PRIMARY}`}
          onClick={onSpinAgain}
          disabled={!revealed || !canSpinAgain}
        >
          Spin again
        </button>
      )}
    </div>
  );
}
