import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi, beforeEach } from "vitest";

const mockIncrement = vi.fn();
const mockEnsurePlayer = vi.fn();
const mockUseMutation = vi.fn<(name: unknown) => (...args: unknown[]) => unknown>(
  (name) => {
    if (name === "counter.increment") return mockIncrement;
    if (name === "players.ensure") return mockEnsurePlayer;
    return () => undefined;
  },
);

vi.mock("convex/react", () => ({
  useMutation: (name: unknown) => mockUseMutation(name),
}));

vi.mock("../../../convex/_generated/api", () => ({
  api: {
    counter: { increment: "counter.increment" },
    players: { ensure: "players.ensure" },
  },
}));

import { Cookie } from "./Cookie";
import { usePendingOwnClicks } from "../../hooks/usePendingOwnClicks";

type CookieProps = React.ComponentProps<typeof Cookie>;
type HarnessProps = Omit<CookieProps, "pendingOwnClicks" | "onBumpPending">;

function CookieHarness(props: HarnessProps) {
  const p = usePendingOwnClicks();
  return (
    <Cookie
      {...props}
      pendingOwnClicks={p.pending}
      onBumpPending={p.bump}
    />
  );
}

type RenderOpts = {
  count?: number | null;
  upgrades?: Partial<Record<string, number>>;
  multipliers?: Partial<Record<string, number>>;
};

function buildProps(opts: RenderOpts): HarnessProps {
  const counter =
    opts.count === undefined
      ? undefined
      : opts.count === null
        ? null
        : { count: opts.count };
  const upgrades = opts.upgrades
    ? Object.fromEntries(
        Object.entries(opts.upgrades).map(([k, n]) => [
          k,
          { owned: n ?? 0, cost: 0 },
        ]),
      )
    : undefined;
  return {
    counter,
    upgrades,
    multipliers: opts.multipliers as CookieProps["multipliers"],
  };
}

function renderCookie(opts: RenderOpts) {
  const props = buildProps(opts);
  const result = render(<CookieHarness {...props} />);
  return {
    ...result,
    reset: (next: RenderOpts) =>
      result.rerender(<CookieHarness {...buildProps(next)} />),
  };
}

describe("Cookie", () => {
  beforeEach(() => {
    vi.useRealTimers();
    mockIncrement.mockReset();
    mockEnsurePlayer.mockReset();
    mockUseMutation.mockClear();
    window.localStorage.setItem("banana-farm:playerId", "test-player");
  });

  test("shows loading state while counter is undefined", () => {
    renderCookie({});
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  test("displays 0 when no counter exists yet", () => {
    renderCookie({ count: null });
    expect(screen.getByTestId("count")).toHaveTextContent("0");
  });

  test("displays the current count", () => {
    renderCookie({ count: 123 });
    expect(screen.getByTestId("count")).toHaveTextContent("123");
  });

  test("shows a 'grown together' subtext under the counter", () => {
    renderCookie({ count: 123 });
    expect(screen.getByText(/grown/i)).toBeInTheDocument();
  });

  test("calls increment mutation after the batch window when cookie clicked", async () => {
    vi.useFakeTimers();
    try {
      renderCookie({ count: 5 });
      fireEvent.click(screen.getByRole("button", { name: /banana/i }));
      expect(mockIncrement).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(mockIncrement).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("batches rapid clicks into a single mutation with count=N", async () => {
    vi.useFakeTimers();
    try {
      renderCookie({ count: 5 });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      fireEvent.click(btn);
      fireEvent.click(btn);
      expect(mockIncrement).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(mockIncrement).toHaveBeenCalledTimes(1);
      expect(mockIncrement).toHaveBeenCalledWith({
        playerId: "test-player",
        serverCode: "public",
        count: 3,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("forwards the stored playerId and count to the increment mutation", async () => {
    vi.useFakeTimers();
    try {
      renderCookie({ count: 5 });
      fireEvent.click(screen.getByRole("button", { name: /banana/i }));
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(mockIncrement).toHaveBeenCalledWith({
        playerId: "test-player",
        serverCode: "public",
        count: 1,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("ensures the player on mount with the stored playerId", () => {
    renderCookie({ count: 5 });
    expect(mockEnsurePlayer).toHaveBeenCalledWith({
      playerId: "test-player",
      serverCode: "public",
    });
  });

  test("does not show +1 popup on initial render", () => {
    renderCookie({ count: 5 });
    expect(screen.queryByText("+1")).not.toBeInTheDocument();
  });

  test("does not show +1 popup when count jumps by a non-cps amount", () => {
    const { reset } = renderCookie({ count: 5 });
    reset({ count: 55 });
    expect(screen.queryByText("+1")).not.toBeInTheDocument();
  });

  test("does not show popup when count decreases from a purchase", () => {
    const { reset } = renderCookie({ count: 50 });
    reset({ count: 40 });
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  });

  test("spawns a +1 popup when the user clicks the cookie", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 5 });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    expect(screen.getAllByText("+1").length).toBe(1);
  });

  test("spawns a popup per click when the user clicks multiple times", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 5 });
    const btn = screen.getByRole("button", { name: /banana/i });
    await user.click(btn);
    await user.click(btn);
    await user.click(btn);
    expect(screen.getAllByText("+1").length).toBe(3);
  });

  test("shows +cps popup when count jumps by the owned cps amount", () => {
    const { reset } = renderCookie({ count: 10, upgrades: { cursor: 2 } });
    reset({ count: 12, upgrades: { cursor: 2 } });
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  test("shows +cps popup reflecting multi-generator total", () => {
    const { reset } = renderCookie({
      count: 100,
      upgrades: { cursor: 3, grandma: 1 },
    });
    // cps = 3*1 + 1*12 = 15
    reset({ count: 115, upgrades: { cursor: 3, grandma: 1 } });
    expect(screen.getByText("+15")).toBeInTheDocument();
  });

  test("click popup shows click power from owned click upgrades", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 50, upgrades: { click: 2 } });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    // click power = 1 + 2 = 3
    expect(screen.getAllByText("+3").length).toBe(1);
  });

  test("does not show popup for unattributed jumps (batched catch-up)", () => {
    const { reset } = renderCookie({ count: 10, upgrades: { cursor: 2 } });
    // cps = 2, clickPower = 1. A jump of 15 matches neither.
    reset({ count: 25, upgrades: { cursor: 2 } });
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  });

  test("farm button gets pulse class when tick adds cps", () => {
    const { reset } = renderCookie({ count: 10, upgrades: { cursor: 2 } });
    reset({ count: 12, upgrades: { cursor: 2 } });
    const btn = screen.getByRole("button", { name: /banana/i });
    expect(btn.className).toMatch(/cookie--pulse/);
  });

  test("farm button does not get pulse class on initial render", () => {
    renderCookie({ count: 10, upgrades: { cursor: 2 } });
    const btn = screen.getByRole("button", { name: /banana/i });
    expect(btn.className).not.toMatch(/cookie--pulse/);
  });

  test("holding Enter does not auto-repeat the click", () => {
    renderCookie({ count: 5 });
    const btn = screen.getByRole("button", { name: /banana/i });
    const allowed = fireEvent.keyDown(btn, { key: "Enter", repeat: true });
    expect(allowed).toBe(false);
  });

  test("single Enter keydown is not prevented", () => {
    renderCookie({ count: 5 });
    const btn = screen.getByRole("button", { name: /banana/i });
    const allowed = fireEvent.keyDown(btn, { key: "Enter", repeat: false });
    expect(allowed).toBe(true);
  });

  test("own-click popup has no inline color (uses default accent)", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 5, upgrades: {} });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    const popup = screen.getByText("+1");
    expect(popup.getAttribute("style") ?? "").not.toMatch(/(^|;)\s*color:/);
  });

  test("cps popup has no inline color (uses default accent)", () => {
    const { reset } = renderCookie({ count: 10, upgrades: { cursor: 2 } });
    reset({ count: 12, upgrades: { cursor: 2 } });
    const popup = screen.getByText("+2");
    expect(popup.getAttribute("style") ?? "").not.toMatch(/(^|;)\s*color:/);
  });

  test("click popup reflects perk-multiplied click power", async () => {
    const user = userEvent.setup();
    renderCookie({
      count: 50,
      upgrades: { click: 3 },
      multipliers: { click: 0.25 },
    });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    // base click power = 1 + 3 = 4; with 0.25x multiplier → 1
    expect(screen.getAllByText("+1").length).toBe(1);
    expect(screen.queryByText("+4")).not.toBeInTheDocument();
  });

  test("cps popup reflects perk-multiplied generator output", () => {
    const { reset } = renderCookie({
      count: 100,
      upgrades: { cursor: 4 },
      multipliers: { cursor: 0.5 },
    });
    // base cps = 4; with 0.5x → 2
    reset({
      count: 102,
      upgrades: { cursor: 4 },
      multipliers: { cursor: 0.5 },
    });
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  test("own click does not double-pop when server confirms delta", async () => {
    const user = userEvent.setup();
    const { reset } = renderCookie({ count: 5, upgrades: {} });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    // server confirms our click: count bumps by clickPower (=1).
    // Remote-click popups are dropped under batching, so only the local
    // click popup should be visible.
    reset({ count: 6, upgrades: {} });
    expect(screen.getAllByText("+1").length).toBe(1);
  });

  test("displays optimistic count bump after click", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 5, upgrades: {} });
    expect(screen.getByTestId("count")).toHaveTextContent("5");
    await user.click(screen.getByRole("button", { name: /banana/i }));
    // clickPower = 1, so optimistic display should be 5 + 1 = 6
    expect(screen.getByTestId("count")).toHaveTextContent("6");
  });

  test("optimistic count reconciles when the batched mutation resolves", async () => {
    vi.useFakeTimers();
    try {
      const resolvers: Array<() => void> = [];
      mockIncrement.mockImplementation(
        () => new Promise<void>((r) => resolvers.push(r)),
      );
      const { reset } = renderCookie({ count: 5, upgrades: {} });
      fireEvent.click(screen.getByRole("button", { name: /banana/i }));
      expect(screen.getByTestId("count")).toHaveTextContent("6");

      // Flush the batch window — mutation fires with count=1
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      // Server commits the batch; reactive count arrives
      reset({ count: 6, upgrades: {} });
      expect(screen.getByTestId("count")).toHaveTextContent("7");

      // Resolve the mutation — pending drains, display converges to 6
      await act(async () => {
        resolvers[0]();
        await Promise.resolve();
      });
      expect(screen.getByTestId("count")).toHaveTextContent("6");
    } finally {
      vi.useRealTimers();
    }
  });

  test("optimistic count stacks multi-click bumps with click upgrades", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 10, upgrades: { click: 2 } });
    // clickPower = 1 + 2 = 3
    const btn = screen.getByRole("button", { name: /banana/i });
    await user.click(btn);
    await user.click(btn);
    // 2 clicks × 3 = +6 optimistic
    expect(screen.getByTestId("count")).toHaveTextContent("16");
  });

  test("batched mutation drains pending by the full batch size on resolve", async () => {
    vi.useFakeTimers();
    try {
      const resolvers: Array<() => void> = [];
      mockIncrement.mockImplementation(
        () => new Promise<void>((r) => resolvers.push(r)),
      );
      const { reset } = renderCookie({ count: 5, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      fireEvent.click(btn);
      fireEvent.click(btn);
      // 3 pending clicks × clickPower=1 → display = 5 + 3 = 8
      expect(screen.getByTestId("count")).toHaveTextContent("8");

      // Flush the batch — single mutation fires with count=3
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(mockIncrement).toHaveBeenCalledTimes(1);

      // Server commits the batch; reactive delivers the +3 jump
      reset({ count: 8, upgrades: {} });

      // Resolve the batched mutation → pending drains by 3 at once
      await act(async () => {
        resolvers[0]();
        await Promise.resolve();
      });
      expect(screen.getByTestId("count")).toHaveTextContent("8");
    } finally {
      vi.useRealTimers();
    }
  });

  test("caps per-batch clicks at 50 and rolls the overflow into the next batch", async () => {
    vi.useFakeTimers();
    try {
      mockIncrement.mockImplementation(() => Promise.resolve());
      renderCookie({ count: 0, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      for (let i = 0; i < 55; i++) {
        fireEvent.click(btn);
      }
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(mockIncrement).toHaveBeenCalledTimes(1);
      expect(mockIncrement).toHaveBeenLastCalledWith({
        playerId: "test-player",
        serverCode: "public",
        count: 50,
      });
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(mockIncrement).toHaveBeenCalledTimes(2);
      expect(mockIncrement).toHaveBeenLastCalledWith({
        playerId: "test-player",
        serverCode: "public",
        count: 5,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("spawns a CRIT popup when the mutation confirms a crit", async () => {
    vi.useFakeTimers();
    try {
      mockIncrement.mockResolvedValue({ added: 10, crits: 1, critGain: 10 });
      renderCookie({ count: 0, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.getByText("CRIT +10")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("spawns one CRIT popup per crit in a batch", async () => {
    vi.useFakeTimers();
    try {
      mockIncrement.mockResolvedValue({ added: 60, crits: 3, critGain: 20 });
      renderCookie({ count: 0, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      fireEvent.click(btn);
      fireEvent.click(btn);
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.getAllByText("CRIT +20")).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });

  test("CRIT popup uses the crit popup class", async () => {
    vi.useFakeTimers();
    try {
      mockIncrement.mockResolvedValue({ added: 5, crits: 1, critGain: 5 });
      renderCookie({ count: 0, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      const popup = screen.getByText("CRIT +5");
      expect(popup.className).toMatch(/popup--crit/);
    } finally {
      vi.useRealTimers();
    }
  });

  test("shows CRIT +0 when crit fires but multiplier is 0 (whiff)", async () => {
    vi.useFakeTimers();
    try {
      mockIncrement.mockResolvedValue({ added: 0, crits: 2, critGain: 0 });
      renderCookie({ count: 0, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      fireEvent.click(btn);
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.getAllByText("CRIT +0")).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test("no CRIT popup when mutation returns crits: 0", async () => {
    vi.useFakeTimers();
    try {
      mockIncrement.mockResolvedValue({ added: 1, crits: 0, critGain: 0 });
      renderCookie({ count: 0, upgrades: {} });
      const btn = screen.getByRole("button", { name: /banana/i });
      fireEvent.click(btn);
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.queryByText(/CRIT/)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
