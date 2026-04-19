import { fireEvent, render, screen } from "@testing-library/react";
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
type HarnessProps = Omit<
  CookieProps,
  "pendingOwnClicks" | "pendingOwnClicksRef" | "onBumpPending"
>;

function CookieHarness(props: HarnessProps) {
  const p = usePendingOwnClicks();
  return (
    <Cookie
      {...props}
      pendingOwnClicks={p.pending}
      pendingOwnClicksRef={p.pendingRef}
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

  test("calls increment mutation when cookie clicked", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 5 });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    expect(mockIncrement).toHaveBeenCalledTimes(1);
  });

  test("forwards the stored playerId to the increment mutation", async () => {
    const user = userEvent.setup();
    renderCookie({ count: 5 });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    expect(mockIncrement).toHaveBeenCalledWith({
      playerId: "test-player",
      serverCode: "public",
    });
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

  test("shows popup when another user's click increases count by clickPower", () => {
    const { reset } = renderCookie({ count: 5, upgrades: {} });
    reset({ count: 6, upgrades: {} });
    expect(screen.getAllByText("+1").length).toBe(1);
  });

  test("remote click popup reflects shared click power from upgrades", () => {
    const { reset } = renderCookie({ count: 10, upgrades: { click: 2 } });
    // clickPower = 1 + 2 = 3
    reset({ count: 13, upgrades: { click: 2 } });
    expect(screen.getAllByText("+3").length).toBe(1);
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

  test("remote-click popup has an inline color style (visually distinct)", () => {
    const { reset } = renderCookie({ count: 5, upgrades: {} });
    reset({ count: 6, upgrades: {} });
    const popup = screen.getByText("+1");
    expect(popup.getAttribute("style") ?? "").toMatch(/color:/);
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
    // server confirms our click: count bumps by clickPower (=1)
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

  test("optimistic count reconciles when server confirms the click", async () => {
    const user = userEvent.setup();
    const { reset } = renderCookie({ count: 5, upgrades: {} });
    await user.click(screen.getByRole("button", { name: /banana/i }));
    expect(screen.getByTestId("count")).toHaveTextContent("6");
    // server catches up — display should stay at 6 (no double-bump)
    reset({ count: 6, upgrades: {} });
    expect(screen.getByTestId("count")).toHaveTextContent("6");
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
});
