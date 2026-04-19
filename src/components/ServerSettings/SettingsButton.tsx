type Props = {
  onClick: () => void;
};

export function SettingsButton({ onClick }: Props) {
  return (
    <button
      type="button"
      className="settings-button fixed top-3 right-3 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-accent/30 bg-[rgba(42,26,12,0.92)] text-lg text-accent shadow-[0_6px_14px_rgba(0,0,0,0.4)] transition-transform hover:-translate-y-px focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
      aria-label="Server settings"
      onClick={onClick}
    >
      ⚙
    </button>
  );
}
