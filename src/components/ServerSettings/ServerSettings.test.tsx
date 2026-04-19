import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi, beforeEach } from "vitest";

const queryResults = new Map<unknown, unknown>();
const mockUseQuery = vi.fn<(name: unknown) => unknown>((name) =>
  queryResults.get(name),
);
const mockCreate = vi.fn();
const mockJoin = vi.fn();
const mockLeave = vi.fn();
const mockUseMutation = vi.fn<(name: unknown) => unknown>((name) => {
  if (name === "servers.create") return mockCreate;
  if (name === "servers.join") return mockJoin;
  if (name === "servers.leave") return mockLeave;
  return vi.fn();
});

vi.mock("convex/react", () => ({
  useQuery: (name: unknown) => mockUseQuery(name),
  useMutation: (name: unknown) => mockUseMutation(name),
}));

vi.mock("../../../convex/_generated/api", () => ({
  api: {
    servers: {
      create: "servers.create",
      join: "servers.join",
      leave: "servers.leave",
      listPublic: "servers.listPublic",
      myMemberships: "servers.myMemberships",
      getByCode: "servers.getByCode",
    },
  },
}));

import { ServerSettingsModal } from "./ServerSettingsModal";
import { SettingsButton } from "./SettingsButton";
import { ServerProvider } from "../../contexts/ServerContext";

function renderWithProvider(ui: React.ReactElement) {
  return render(<ServerProvider>{ui}</ServerProvider>);
}

beforeEach(() => {
  queryResults.clear();
  queryResults.set("servers.getByCode", {
    code: "public",
    name: "Public Farm",
    mode: "communal",
    isPublic: true,
    hasPassword: false,
    memberCount: 3,
  });
  queryResults.set("servers.listPublic", [
    {
      code: "public",
      name: "Public Farm",
      mode: "communal",
      isPublic: true,
      hasPassword: false,
      memberCount: 3,
    },
    {
      code: "beta",
      name: "Beta Club",
      mode: "independent",
      isPublic: true,
      hasPassword: false,
      memberCount: 1,
    },
  ]);
  queryResults.set("servers.myMemberships", []);
  window.localStorage.setItem("banana-farm:playerId", "test-player");
  window.localStorage.setItem("banana-farm:activeServerCode", "public");
  mockCreate.mockReset();
  mockJoin.mockReset();
  mockLeave.mockReset();
});

describe("SettingsButton", () => {
  test("renders a gear button with accessible name", () => {
    render(<SettingsButton onClick={() => {}} />);
    expect(
      screen.getByRole("button", { name: /server settings/i }),
    ).toBeInTheDocument();
  });

  test("clicking calls onClick", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<SettingsButton onClick={onClick} />);
    await user.click(screen.getByRole("button", { name: /server settings/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("ServerSettingsModal", () => {
  test("renders a dialog with tabs and the current server's name", () => {
    renderWithProvider(<ServerSettingsModal onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: /server settings/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /current/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /browse/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /create/i })).toBeInTheDocument();
    expect(screen.getByText(/Public Farm/)).toBeInTheDocument();
  });

  test("switching to Browse tab shows public server list", async () => {
    const user = userEvent.setup();
    renderWithProvider(<ServerSettingsModal onClose={() => {}} />);
    await user.click(screen.getByRole("tab", { name: /browse/i }));
    const list = screen.getByTestId("public-server-list");
    expect(list).toBeInTheDocument();
    expect(list).toHaveTextContent("Public Farm");
    expect(list).toHaveTextContent("Beta Club");
  });

  test("clicking Join on a passwordless row calls join", async () => {
    const user = userEvent.setup();
    mockJoin.mockResolvedValue({ ok: true, code: "public" });
    renderWithProvider(<ServerSettingsModal onClose={() => {}} />);
    await user.click(screen.getByRole("tab", { name: /browse/i }));
    const list = screen.getByTestId("public-server-list");
    const betaRow = list.children[1] as HTMLElement;
    await user.click(betaRow.querySelector("button")!);
    expect(mockJoin).toHaveBeenCalledTimes(1);
  });

  test("Current button on your own server is disabled", async () => {
    const user = userEvent.setup();
    renderWithProvider(<ServerSettingsModal onClose={() => {}} />);
    await user.click(screen.getByRole("tab", { name: /browse/i }));
    const list = screen.getByTestId("public-server-list");
    const publicRow = list.children[0] as HTMLElement;
    expect(publicRow.querySelector("button")).toBeDisabled();
  });

  test("Create tab submits with name + mode + visibility", async () => {
    const user = userEvent.setup();
    mockCreate.mockResolvedValue({ code: "newcode" });
    renderWithProvider(<ServerSettingsModal onClose={() => {}} />);
    await user.click(screen.getByRole("tab", { name: /create/i }));
    await user.type(screen.getByPlaceholderText(/My farm/), "Alpha Farm");
    await user.click(screen.getByRole("radio", { name: /independent/i }));
    await user.click(screen.getByRole("button", { name: /create \+ join/i }));
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Alpha Farm",
        mode: "independent",
        isPublic: true,
        playerId: "test-player",
      }),
    );
  });

  test("Leave button is disabled when on public server", () => {
    renderWithProvider(<ServerSettingsModal onClose={() => {}} />);
    expect(
      screen.getByRole("button", { name: /leave server/i }),
    ).toBeDisabled();
  });
});
