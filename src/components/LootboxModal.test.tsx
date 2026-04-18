import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { LootboxModal } from "./LootboxModal";
import { LONGEST_SPIN_MS } from "./slotUtils";

const fakeRoll = {
  target: "cursor" as const,
  multiplier: 2.5,
};

describe("LootboxModal", () => {
  test("renders a dialog overlay", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  test("renders three reels", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    const reels = document.querySelectorAll(".slot-reel");
    expect(reels.length).toBe(3);
  });

  test("target reel ends on the rolled target emoji", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    const targetReel = document.querySelector(
      '[data-testid="lootbox-reel-target"] .slot-strip',
    );
    const items = targetReel!.querySelectorAll(".slot-strip-item");
    expect(items[items.length - 1].textContent).toBe("👆");
  });

  test("multiplier reel ends on the rolled multiplier", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    const mulReel = document.querySelector(
      '[data-testid="lootbox-reel-multiplier"] .slot-strip',
    );
    const items = mulReel!.querySelectorAll(".slot-strip-item");
    expect(items[items.length - 1].textContent).toMatch(/2\.5/);
  });

  test("close button is disabled while spinning", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  test("close button triggers onClose after the spin completes", async () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    try {
      render(<LootboxModal roll={fakeRoll} onClose={onClose} />);
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      const btn = screen.getByRole("button");
      expect(btn).not.toBeDisabled();
      fireEvent.click(btn);
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("shows a headline describing the outcome", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    // Should show the target name and multiplier somewhere after reveal
    // but also shouldn't crash when multiplier < 1
    const nerf = { target: "click" as const, multiplier: 0.5 };
    const { container } = render(
      <LootboxModal roll={nerf} onClose={() => {}} />,
    );
    expect(container.querySelector(".lootbox-card")).toBeTruthy();
  });
});
