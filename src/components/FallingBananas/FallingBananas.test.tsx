import { render, screen, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FallingBananas } from "./FallingBananas";

function upgradesFor(owned: Partial<Record<string, number>>) {
  const list: Record<string, { owned: number; cost: number }> = {};
  for (const [key, count] of Object.entries(owned)) {
    list[key] = { owned: count ?? 0, cost: 0 };
  }
  return list;
}

describe("FallingBananas", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("does not spawn bananas when cps is zero", () => {
    render(<FallingBananas upgrades={upgradesFor({})} />);
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryAllByTestId("falling-banana").length).toBe(0);
  });

  test("spawns at least one banana when cps is positive", () => {
    render(<FallingBananas upgrades={upgradesFor({ cursor: 4 })} />);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryAllByTestId("falling-banana").length).toBeGreaterThan(0);
  });

  test("caps concurrent bananas at MAX_BANANAS", () => {
    render(<FallingBananas upgrades={upgradesFor({ mine: 1000 })} />);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryAllByTestId("falling-banana").length).toBeLessThanOrEqual(25);
  });

  test("renders inside a fixed background layer", () => {
    const { container } = render(
      <FallingBananas upgrades={upgradesFor({ cursor: 1 })} />,
    );
    const layer = container.querySelector(".falling-bananas");
    expect(layer).not.toBeNull();
    expect(layer).toHaveAttribute("aria-hidden", "true");
  });

  test("treats undefined upgrades as zero cps", () => {
    render(<FallingBananas upgrades={undefined} />);
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryAllByTestId("falling-banana").length).toBe(0);
  });
});
