import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { LootboxModal } from "./LootboxModal";
import { LONGEST_SPIN_MS } from "./slotUtils";

const fakePerk = {
  key: "cursor-2x",
  name: "Cursor Boost",
  emoji: "👆",
  target: "cursor",
  multiplier: 2,
};

describe("LootboxModal", () => {
  test("renders a dialog overlay", () => {
    render(<LootboxModal perk={fakePerk} onClose={() => {}} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  test("shows the rolled perk's name", () => {
    render(<LootboxModal perk={fakePerk} onClose={() => {}} />);
    expect(screen.getByText(/Cursor Boost/i)).toBeInTheDocument();
  });

  test("shows the multiplier label", () => {
    render(<LootboxModal perk={fakePerk} onClose={() => {}} />);
    expect(screen.getByText(/2×/)).toBeInTheDocument();
  });

  test("close button triggers onClose callback after the spin completes", async () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    try {
      render(<LootboxModal perk={fakePerk} onClose={onClose} />);
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      const btn = screen.getByRole("button", { name: /nice/i });
      expect(btn).not.toBeDisabled();
      fireEvent.click(btn);
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("close button is disabled while the reel is spinning", () => {
    render(<LootboxModal perk={fakePerk} onClose={() => {}} />);
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
  });

  test("renders a reel strip ending on the rolled emoji", () => {
    render(<LootboxModal perk={fakePerk} onClose={() => {}} />);
    const strip = document.querySelector(".slot-strip");
    expect(strip).toBeTruthy();
    const items = strip!.querySelectorAll(".slot-strip-item");
    expect(items[items.length - 1].textContent).toBe("👆");
  });

  test("displays the unlucky perk label when unlucky is rolled", () => {
    const unlucky = {
      key: "unlucky",
      name: "Butterfingers",
      emoji: "🤡",
      target: "click",
      multiplier: 0.5,
    };
    render(<LootboxModal perk={unlucky} onClose={() => {}} />);
    expect(screen.getByText(/Butterfingers/i)).toBeInTheDocument();
    expect(screen.getByText(/0\.5×/)).toBeInTheDocument();
  });
});
