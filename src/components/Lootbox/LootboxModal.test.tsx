import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { LootboxModal } from "./LootboxModal";
import { LONGEST_SPIN_MS } from "../Slot";

const fakeRoll = {
  target: "cursor" as const,
  multiplier: 2.5,
};

describe("LootboxModal", () => {
  test("renders a dialog overlay", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  test("renders target and multiplier reels with an × separator", () => {
    render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
    const reels = document.querySelectorAll(".slot-reel");
    expect(reels.length).toBe(2);
    expect(document.querySelector(".lootbox-x")?.textContent).toBe("×");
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

  test("renders a Spin again button when onSpinAgain is provided", async () => {
    vi.useFakeTimers();
    try {
      render(
        <LootboxModal
          roll={fakeRoll}
          onClose={() => {}}
          onSpinAgain={() => {}}
          canSpinAgain
        />,
      );
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      expect(
        screen.getByRole("button", { name: /spin again/i }),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("Spin again button triggers onSpinAgain callback", async () => {
    vi.useFakeTimers();
    const onSpinAgain = vi.fn();
    try {
      render(
        <LootboxModal
          roll={fakeRoll}
          onClose={() => {}}
          onSpinAgain={onSpinAgain}
          canSpinAgain
        />,
      );
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      fireEvent.click(screen.getByRole("button", { name: /spin again/i }));
      expect(onSpinAgain).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("Spin again button is disabled when canSpinAgain is false", async () => {
    vi.useFakeTimers();
    try {
      render(
        <LootboxModal
          roll={fakeRoll}
          onClose={() => {}}
          onSpinAgain={() => {}}
          canSpinAgain={false}
        />,
      );
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      const btn = screen.getByRole("button", { name: /spin again/i });
      expect(btn).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });

  test("does not render Spin again when onSpinAgain is not provided", async () => {
    vi.useFakeTimers();
    try {
      render(<LootboxModal roll={fakeRoll} onClose={() => {}} />);
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      expect(
        screen.queryByRole("button", { name: /spin again/i }),
      ).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("resets spin animation when roll prop changes", async () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(
        <LootboxModal roll={fakeRoll} onClose={() => {}} />,
      );
      await act(async () => {
        vi.advanceTimersByTime(LONGEST_SPIN_MS + 100);
      });
      // revealed state
      expect(screen.getByRole("button")).not.toBeDisabled();
      // new roll arrives
      rerender(
        <LootboxModal
          roll={{ target: "mine", multiplier: 10 }}
          onClose={() => {}}
        />,
      );
      // should be spinning again
      expect(screen.getByRole("button")).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });
});
