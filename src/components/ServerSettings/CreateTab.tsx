import { useState } from "react";

type Props = {
  pending: boolean;
  onCreate: (args: {
    code?: string;
    name: string;
    mode: "communal" | "independent";
    isPublic: boolean;
    password?: string;
  }) => void;
};

export function CreateTab({ pending, onCreate }: Props) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"communal" | "independent">("communal");
  const [isPublic, setIsPublic] = useState(true);
  const [password, setPassword] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      code: code.trim() ? code.trim().toLowerCase() : undefined,
      mode,
      isPublic,
      password: password || undefined,
    });
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3"
      aria-label="Create a new server"
    >
      <label className="flex flex-col gap-1">
        <span className="text-[0.8rem] uppercase tracking-wide text-muted">
          Name
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="My farm"
          required
          className="rounded-lg border border-accent/30 bg-black/30 px-3 py-2 text-base text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[0.8rem] uppercase tracking-wide text-muted">
          Code (optional — auto-generated if empty)
        </span>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="code4to12"
          pattern="[a-zA-Z0-9\-]{4,12}"
          className="rounded-lg border border-accent/30 bg-black/30 px-3 py-2 font-mono text-base text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[0.8rem] uppercase tracking-wide text-muted">
          Mode
        </legend>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-accent/20 bg-black/20 px-3 py-2 text-sm text-fg transition-colors hover:border-accent/40 has-[:checked]:border-accent/60 has-[:checked]:bg-accent/10">
          <input
            type="radio"
            name="mode"
            value="communal"
            checked={mode === "communal"}
            onChange={() => setMode("communal")}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 flex-shrink-0 rounded-full border-2 border-accent/40 bg-black/40 transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-fg peer-focus-visible:outline-offset-2"
          />
          <span>
            <span className="font-semibold">Communal</span>{" "}
            <span className="text-muted">— shared counter and upgrades; everyone farms together.</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-accent/20 bg-black/20 px-3 py-2 text-sm text-fg transition-colors hover:border-accent/40 has-[:checked]:border-accent/60 has-[:checked]:bg-accent/10">
          <input
            type="radio"
            name="mode"
            value="independent"
            checked={mode === "independent"}
            onChange={() => setMode("independent")}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 flex-shrink-0 rounded-full border-2 border-accent/40 bg-black/40 transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-fg peer-focus-visible:outline-offset-2"
          />
          <span>
            <span className="font-semibold">Independent</span>{" "}
            <span className="text-muted">— every player has their own counter; leaderboard ranks by lifetime bananas on this server.</span>
          </span>
        </label>
      </fieldset>

      <label className="relative flex cursor-pointer items-center gap-3 text-sm text-fg">
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(e) => setIsPublic(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="h-5 w-5 flex-shrink-0 rounded-md border-2 border-accent/40 bg-black/40 transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-fg peer-focus-visible:outline-offset-2"
        />
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="#2a1a0c"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="pointer-events-none absolute left-[2px] top-1/2 h-5 w-5 -translate-y-1/2 p-[3px] opacity-0 peer-checked:opacity-100"
        >
          <path d="M3 8.5L6.5 12L13 4.5" />
        </svg>
        <span>Show in the public server list</span>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[0.8rem] uppercase tracking-wide text-muted">
          Password (optional)
        </span>
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          placeholder="leave blank for open server"
          className="rounded-lg border border-accent/30 bg-black/30 px-3 py-2 text-base text-fg focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
        />
      </label>

      <button
        type="submit"
        disabled={pending || !name.trim()}
        className="cursor-pointer rounded-lg bg-accent px-4 py-2 font-bold text-[#2a1a0c] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-fg focus-visible:outline-offset-[3px]"
      >
        Create + join
      </button>
    </form>
  );
}
