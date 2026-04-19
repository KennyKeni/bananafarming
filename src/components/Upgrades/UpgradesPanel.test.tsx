import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi, beforeEach } from "vitest";

const mockUseQuery = vi.fn<(name: unknown) => unknown>();
const mockBuy = vi.fn();
const mockOpenLootbox = vi.fn<(...args: unknown[]) => Promise<unknown>>();
const mockUseMutation = vi.fn<(name: unknown) => unknown>((name) => {
  if (name === "perks.openLootbox") return mockOpenLootbox;
  return mockBuy;
});

vi.mock("convex/react", () => ({
  useQuery: (name: unknown) => mockUseQuery(name),
  useMutation: (name: unknown) => mockUseMutation(name),
}));

vi.mock("../../../convex/_generated/api", () => ({
  api: {
    counter: { get: "counter.get", increment: "counter.increment" },
    upgrades: { list: "upgrades.list", buy: "upgrades.buy" },
    perks: {
      multipliers: "perks.multipliers",
      recentRolls: "perks.recentRolls",
      lootboxCost: "perks.lootboxCost",
      openLootbox: "perks.openLootbox",
    },
  },
}));

import { UpgradesPanel } from "./UpgradesPanel";

function mockQueries(opts: {
  count?: number;
  list?: Record<string, { owned: number; cost: number }>;
  multipliers?: Record<string, number>;
  lootboxCost?: { cost: number };
}) {
  mockUseQuery.mockImplementation((name) => {
    if (name === "counter.get") {
      return { _id: "x", _creationTime: 0, count: opts.count ?? 0 };
    }
    if (name === "upgrades.list") {
      return (
        opts.list ?? {
          cursor: { owned: 0, cost: 10 },
          click: { owned: 0, cost: 5 },
          grandma: { owned: 0, cost: 100 },
          farm: { owned: 0, cost: 1000 },
          mine: { owned: 0, cost: 10000 },
          gstack: { owned: 0, cost: 1000000000 },
        }
      );
    }
    if (name === "perks.multipliers") {
      return opts.multipliers ?? {
        cursor: 1,
        grandma: 1,
        farm: 1,
        mine: 1,
        click: 1,
      };
    }
    if (name === "perks.lootboxCost") {
      return opts.lootboxCost ?? { cost: 500 };
    }
    return undefined;
  });
}

describe("UpgradesPanel", () => {
  beforeEach(() => {
    window.localStorage.setItem("banana-farm:playerId", "test-player");
    mockUseQuery.mockReset();
    mockBuy.mockReset();
    mockOpenLootbox.mockReset();
    mockUseMutation.mockClear();
    mockUseMutation.mockImplementation((name) => {
      if (name === "perks.openLootbox") return mockOpenLootbox;
      return mockBuy;
    });
  });

  test("renders a row for each configured upgrade", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel />);
    expect(screen.getByText(/cursor/i)).toBeInTheDocument();
    expect(screen.getByTestId("upgrade-row-click")).toBeInTheDocument();
    expect(screen.getByText(/grandma/i)).toBeInTheDocument();
    expect(screen.getByText(/farm/i)).toBeInTheDocument();
    expect(screen.getByText(/mine/i)).toBeInTheDocument();
  });

  test("click upgrade row shows click power not cps", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel />);
    const clickRow = screen.getByTestId("upgrade-row-click");
    expect(within(clickRow).getByText(/\+1\/click/)).toBeInTheDocument();
  });

  test("each row shows cost and cps", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel />);
    const cursorRow = screen.getByTestId("upgrade-row-cursor");
    expect(within(cursorRow).getByText(/10/)).toBeInTheDocument();
    expect(within(cursorRow).getByText(/1\/s/)).toBeInTheDocument();
  });

  test("each row shows owned count", () => {
    mockQueries({
      count: 1000,
      list: {
        cursor: { owned: 3, cost: 15 },
        grandma: { owned: 0, cost: 100 },
        farm: { owned: 0, cost: 1000 },
        mine: { owned: 0, cost: 10000 },
      },
    });
    render(<UpgradesPanel />);
    const cursorRow = screen.getByTestId("upgrade-row-cursor");
    expect(within(cursorRow).getByText(/owned:\s*3/i)).toBeInTheDocument();
  });

  test("clicking an affordable row calls buy with its key", async () => {
    mockQueries({ count: 1000 });
    const user = userEvent.setup();
    render(<UpgradesPanel />);
    await user.click(screen.getByTestId("upgrade-row-cursor"));
    expect(mockBuy).toHaveBeenCalledTimes(1);
    expect(mockBuy).toHaveBeenCalledWith({
      key: "cursor",
      playerId: "test-player",
      serverCode: "public",
    });
  });

  test("rows whose cost exceeds current count are disabled", () => {
    mockQueries({ count: 50 });
    render(<UpgradesPanel />);
    expect(screen.getByTestId("upgrade-row-cursor")).toBeEnabled();
    expect(screen.getByTestId("upgrade-row-grandma")).toBeDisabled();
    expect(screen.getByTestId("upgrade-row-farm")).toBeDisabled();
    expect(screen.getByTestId("upgrade-row-mine")).toBeDisabled();
  });

  test("clicking a disabled row does not call buy", async () => {
    mockQueries({ count: 50 });
    const user = userEvent.setup();
    render(<UpgradesPanel />);
    await user.click(screen.getByTestId("upgrade-row-grandma"));
    expect(mockBuy).not.toHaveBeenCalled();
  });

  test("shows loading state while queries are pending", () => {
    mockUseQuery.mockReturnValue(undefined);
    render(<UpgradesPanel />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  test("toggle button is present with aria-expanded=false by default", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel />);
    const toggle = screen.getByRole("button", { name: /shop/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "upgrades-panel");
  });

  test("clicking toggle flips aria-expanded and adds open class to panel", async () => {
    mockQueries({ count: 0 });
    const user = userEvent.setup();
    render(<UpgradesPanel />);
    const toggle = screen.getByRole("button", { name: /shop/i });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById("upgrades-panel");
    expect(panel?.className).toMatch(/\bopen\b/);
  });

  test("panel has role=region and matching id for aria-controls", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel />);
    const panel = document.getElementById("upgrades-panel");
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveAttribute("role", "region");
  });

  test("mobileOpen prop drives the open class on the panel", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel mobileOpen={true} />);
    const panel = document.getElementById("upgrades-panel");
    expect(panel?.className).toMatch(/\bopen\b/);
  });

  test("renders an X close button when mobileOpen is true", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel mobileOpen={true} />);
    expect(
      screen.getByRole("button", { name: /close shop/i }),
    ).toBeInTheDocument();
  });

  test("does not render X close button when mobileOpen is false", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel mobileOpen={false} />);
    expect(
      screen.queryByRole("button", { name: /close shop/i }),
    ).not.toBeInTheDocument();
  });

  test("clicking the X close button calls onMobileToggle", async () => {
    mockQueries({ count: 0 });
    const onMobileToggle = vi.fn();
    const user = userEvent.setup();
    render(
      <UpgradesPanel mobileOpen={true} onMobileToggle={onMobileToggle} />,
    );
    await user.click(screen.getByRole("button", { name: /close shop/i }));
    expect(onMobileToggle).toHaveBeenCalledTimes(1);
  });

  test("does not render the Shop pill when mobileAnyOpen is true", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel mobileAnyOpen={true} />);
    const pill = screen
      .queryAllByRole("button", { name: /^shop$/i })
      .find((el) => el.classList.contains("upgrades-toggle"));
    expect(pill).toBeUndefined();
  });

  test("clicking the Shop pill calls onMobileToggle when controlled", async () => {
    mockQueries({ count: 0 });
    const onMobileToggle = vi.fn();
    const user = userEvent.setup();
    render(<UpgradesPanel onMobileToggle={onMobileToggle} />);
    await user.click(screen.getByRole("button", { name: /^shop$/i }));
    expect(onMobileToggle).toHaveBeenCalledTimes(1);
  });

  test("renders a lootbox row in the shop", () => {
    mockQueries({ count: 2000 });
    render(<UpgradesPanel />);
    expect(screen.getByTestId("special-row-lootbox")).toBeInTheDocument();
  });

  test("lootbox row shows a flat cost (500) that does not scale", () => {
    mockQueries({ count: 5000 });
    render(<UpgradesPanel />);
    const row = screen.getByTestId("special-row-lootbox");
    expect(within(row).getByText("500")).toBeInTheDocument();
  });

  test("lootbox row is disabled when count is below the cost", () => {
    mockQueries({ count: 100 });
    render(<UpgradesPanel />);
    expect(screen.getByTestId("special-row-lootbox")).toBeDisabled();
  });

  test("clicking the lootbox row calls openLootbox with the playerId", async () => {
    mockQueries({ count: 2000 });
    mockOpenLootbox.mockResolvedValue({ target: "cursor", multiplier: 2 });
    const user = userEvent.setup();
    render(<UpgradesPanel />);
    await user.click(screen.getByTestId("special-row-lootbox"));
    expect(mockOpenLootbox).toHaveBeenCalledTimes(1);
    expect(mockOpenLootbox).toHaveBeenCalledWith({
      playerId: "test-player",
      serverCode: "public",
    });
  });

  test("perks section is hidden when all multipliers are 1", () => {
    mockQueries({ count: 0 });
    render(<UpgradesPanel />);
    expect(screen.queryByTestId("perks-collected")).not.toBeInTheDocument();
  });

  test("perks section lists only targets whose multiplier ≠ 1", () => {
    mockQueries({
      count: 0,
      multipliers: { cursor: 2.5, grandma: 1, farm: 0.5, mine: 1, click: 1 },
    });
    render(<UpgradesPanel />);
    const section = screen.getByTestId("perks-collected");
    expect(within(section).getByText(/Cursor/i)).toBeInTheDocument();
    expect(within(section).getByText(/2\.5×/)).toBeInTheDocument();
    expect(within(section).getByText(/Farm/i)).toBeInTheDocument();
    expect(within(section).getByText(/0\.5×/)).toBeInTheDocument();
    expect(within(section).queryByText(/Grandma/i)).not.toBeInTheDocument();
    expect(within(section).queryByText(/Mine/i)).not.toBeInTheDocument();
  });
});
