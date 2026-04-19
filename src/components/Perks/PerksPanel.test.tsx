import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi, beforeEach } from "vitest";

const mockUseQuery = vi.fn<(name: unknown) => unknown>();
const mockOpenLootbox = vi.fn<(...args: unknown[]) => Promise<unknown>>();
const mockResetPerks = vi.fn<(...args: unknown[]) => Promise<unknown>>();
const mockUseMutation = vi.fn<(name: unknown) => unknown>((name) => {
  if (name === "perks.openLootbox") return mockOpenLootbox;
  if (name === "perks.resetPerks") return mockResetPerks;
  return vi.fn();
});

vi.mock("convex/react", () => ({
  useQuery: (name: unknown) => mockUseQuery(name),
  useMutation: (name: unknown) => mockUseMutation(name),
}));

vi.mock("../../../convex/_generated/api", () => ({
  api: {
    perks: {
      recentRolls: "perks.recentRolls",
      lootboxCost: "perks.lootboxCost",
      openLootbox: "perks.openLootbox",
      resetPerks: "perks.resetPerks",
    },
  },
}));

import { PerksPanel } from "./PerksPanel";

const DEFAULT_MULTIPLIERS: Record<string, number> = {
  cursor: 1,
  grandma: 1,
  farm: 1,
  mine: 1,
  click: 1,
};

type RenderOpts = {
  count?: number | null;
  multipliers?: Record<string, number>;
  lootboxCost?: { cost: number };
  pendingQueries?: boolean;
};

type PanelProps = React.ComponentProps<typeof PerksPanel>;

function renderPanel(opts: RenderOpts = {}, extraProps: Partial<PanelProps> = {}) {
  mockUseQuery.mockImplementation((name) => {
    if (name === "perks.lootboxCost") return opts.lootboxCost ?? { cost: 500 };
    return undefined;
  });

  if (opts.pendingQueries) {
    return render(
      <PerksPanel
        counter={undefined}
        multipliers={undefined}
        {...extraProps}
      />,
    );
  }

  const counter =
    opts.count === null
      ? null
      : { _id: "x", _creationTime: 0, count: opts.count ?? 0 };
  return render(
    <PerksPanel
      counter={counter}
      multipliers={opts.multipliers ?? DEFAULT_MULTIPLIERS}
      {...extraProps}
    />,
  );
}

describe("PerksPanel", () => {
  beforeEach(() => {
    window.localStorage.setItem("banana-farm:playerId", "test-player");
    mockUseQuery.mockReset();
    mockOpenLootbox.mockReset();
    mockResetPerks.mockReset();
    mockUseMutation.mockClear();
    mockUseMutation.mockImplementation((name) => {
      if (name === "perks.openLootbox") return mockOpenLootbox;
      if (name === "perks.resetPerks") return mockResetPerks;
      return vi.fn();
    });
  });

  test("shows loading state when counter is undefined", () => {
    renderPanel({ pendingQueries: true });
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  test("toggle button is present with aria-expanded=false by default", () => {
    renderPanel({ count: 0 });
    const toggle = screen
      .getAllByRole("button", { name: /^perks$/i })
      .find((el) => el.classList.contains("perks-toggle"));
    expect(toggle).toBeDefined();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "perks-panel");
  });

  test("panel has role=region and matching id for aria-controls", () => {
    renderPanel({ count: 0 });
    const panel = document.getElementById("perks-panel");
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveAttribute("role", "region");
  });

  test("mobileOpen prop drives the open class on the panel", () => {
    renderPanel({ count: 0 }, { mobileOpen: true });
    const panel = document.getElementById("perks-panel");
    expect(panel?.className).toMatch(/\bopen\b/);
  });

  test("renders an X close button when mobileOpen is true", () => {
    renderPanel({ count: 0 }, { mobileOpen: true });
    expect(
      screen.getByRole("button", { name: /close perks/i }),
    ).toBeInTheDocument();
  });

  test("clicking the X close button calls onMobileToggle", async () => {
    const onMobileToggle = vi.fn();
    const user = userEvent.setup();
    renderPanel({ count: 0 }, { mobileOpen: true, onMobileToggle });
    await user.click(screen.getByRole("button", { name: /close perks/i }));
    expect(onMobileToggle).toHaveBeenCalledTimes(1);
  });

  test("does not render the Perks pill when mobileAnyOpen is true", () => {
    renderPanel({ count: 0 }, { mobileAnyOpen: true });
    const pill = screen
      .queryAllByRole("button", { name: /^perks$/i })
      .find((el) => el.classList.contains("perks-toggle"));
    expect(pill).toBeUndefined();
  });

  test("renders the lootbox row", () => {
    renderPanel({ count: 2000 });
    expect(screen.getByTestId("special-row-lootbox")).toBeInTheDocument();
  });

  test("lootbox row shows the cost returned by the lootboxCost query", () => {
    renderPanel({ count: 5000 });
    const row = screen.getByTestId("special-row-lootbox");
    expect(within(row).getByText("500")).toBeInTheDocument();
  });

  test("lootbox row is disabled when count is below the cost", () => {
    renderPanel({ count: 100 });
    expect(screen.getByTestId("special-row-lootbox")).toBeDisabled();
  });

  test("clicking the lootbox row calls openLootbox with the playerId", async () => {
    mockOpenLootbox.mockResolvedValue({ target: "cursor", multiplier: 2 });
    const user = userEvent.setup();
    renderPanel({ count: 2000 });
    await user.click(screen.getByTestId("special-row-lootbox"));
    expect(mockOpenLootbox).toHaveBeenCalledTimes(1);
    expect(mockOpenLootbox).toHaveBeenCalledWith({
      playerId: "test-player",
      serverCode: "public",
    });
  });

  test("renders a reset-perks row at 0 cost", () => {
    renderPanel({ count: 0 });
    const row = screen.getByTestId("special-row-reset-perks");
    expect(row).toBeInTheDocument();
    expect(within(row).getByText(/0/)).toBeInTheDocument();
  });

  test("clicking reset-perks calls resetPerks mutation with playerId and serverCode", async () => {
    mockResetPerks.mockResolvedValue({ cleared: 2 });
    const user = userEvent.setup();
    renderPanel({
      count: 0,
      multipliers: { cursor: 2, grandma: 1, farm: 1, mine: 1, click: 1 },
    });
    await user.click(screen.getByTestId("special-row-reset-perks"));
    expect(mockResetPerks).toHaveBeenCalledTimes(1);
    expect(mockResetPerks).toHaveBeenCalledWith({
      playerId: "test-player",
      serverCode: "public",
    });
  });

  test("perks section is hidden when all multipliers are 1", () => {
    renderPanel({ count: 0 });
    expect(screen.queryByTestId("perks-collected")).not.toBeInTheDocument();
  });

  test("perks section lists only targets whose multiplier is not 1", () => {
    renderPanel({
      count: 0,
      multipliers: { cursor: 2.5, grandma: 1, farm: 0.5, mine: 1, click: 1 },
    });
    const section = screen.getByTestId("perks-collected");
    expect(within(section).getByText(/Cursor/i)).toBeInTheDocument();
    expect(within(section).getByText(/2\.5×/)).toBeInTheDocument();
    expect(within(section).getByText(/Farm/i)).toBeInTheDocument();
    expect(within(section).getByText(/0\.5×/)).toBeInTheDocument();
    expect(within(section).queryByText(/Grandma/i)).not.toBeInTheDocument();
    expect(within(section).queryByText(/Mine/i)).not.toBeInTheDocument();
  });

  test("lootbox row becomes affordable with optimisticBananas", () => {
    renderPanel({ count: 400 }, { optimisticBananas: 200 });
    expect(screen.getByTestId("special-row-lootbox")).toBeEnabled();
  });
});
