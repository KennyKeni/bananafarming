import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  totalClickPower,
  totalCps,
  type UpgradeKey,
} from "../../../convex/upgrades/config";
import type { PerkTarget } from "../../../convex/perks/config";
import { usePlayerId } from "../../hooks/usePlayerId";
import { useServer } from "../../contexts/ServerContext";
import { formatNumber } from "../../format";
import { CookieButton } from "./CookieButton";
import { Popup } from "./Popup";
import { useClickPopups } from "./useClickPopups";

const PULSE_DURATION_MS = 180;
const BATCH_WINDOW_MS = 150;
const MAX_BATCH_CLICKS = 50;

type Props = {
  counter: { count: number } | null | undefined;
  upgrades: Record<string, { owned: number; cost: number }> | undefined;
  multipliers: Record<PerkTarget, number> | undefined;
  pendingOwnClicks: number;
  onBumpPending: (delta: number) => void;
};

export function Cookie({
  counter,
  upgrades,
  multipliers,
  pendingOwnClicks,
  onBumpPending,
}: Props) {
  const playerId = usePlayerId();
  const { code: serverCode } = useServer();
  const increment = useMutation(api.counter.increment);
  const ensurePlayer = useMutation(api.players.ensure);
  const { popups, spawn } = useClickPopups();
  const [pulsing, setPulsing] = useState(false);
  const prevCountRef = useRef<number | null>(null);
  const bufferRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const serverCount = counter?.count ?? 0;
  const ready = counter !== undefined;

  const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
  if (upgrades) {
    for (const [key, row] of Object.entries(upgrades) as [
      UpgradeKey,
      { owned: number },
    ][]) {
      ownedByKey[key] = row.owned;
    }
  }
  const mulByTarget = (multipliers ?? {}) as Partial<Record<PerkTarget, number>>;
  const cps = totalCps(ownedByKey, mulByTarget);
  const clickPower = totalClickPower(ownedByKey, mulByTarget);

  const displayCount = serverCount + pendingOwnClicks * clickPower;

  useEffect(() => {
    if (!ready) return;
    const prev = prevCountRef.current;
    prevCountRef.current = serverCount;
    if (prev === null) return;
    const delta = serverCount - prev;
    if (delta <= 0) return;
    if (cps > 0 && delta === cps) {
      spawn(`+${formatNumber(cps)}`, 0, -40);
      setPulsing(true);
      const t = setTimeout(() => setPulsing(false), PULSE_DURATION_MS);
      return () => clearTimeout(t);
    }
  }, [serverCount, cps, ready, spawn]);

  useEffect(() => {
    void ensurePlayer({ playerId, serverCode });
  }, [ensurePlayer, playerId, serverCode]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const flushBatch = () => {
    timerRef.current = null;
    const n = bufferRef.current;
    if (n === 0) return;
    bufferRef.current = 0;
    const toSend = Math.min(n, MAX_BATCH_CLICKS);
    const overflow = n - toSend;
    if (overflow > 0) {
      bufferRef.current = overflow;
      timerRef.current = setTimeout(flushBatch, BATCH_WINDOW_MS);
    }
    const result = increment({ playerId, serverCode, count: toSend });
    if (result instanceof Promise) {
      result.then(
        (res) => {
          onBumpPending(-toSend);
          if (
            res &&
            typeof res === "object" &&
            "crits" in res &&
            typeof (res as { crits: unknown }).crits === "number" &&
            (res as { crits: number }).crits > 0
          ) {
            const { crits, critGain } = res as {
              crits: number;
              critGain: number;
            };
            for (let i = 0; i < crits; i++) {
              const angle = Math.random() * Math.PI * 2;
              const radius = 40 + Math.random() * 70;
              spawn(
                `CRIT +${formatNumber(critGain)}`,
                Math.cos(angle) * radius,
                Math.sin(angle) * radius,
                undefined,
                "crit",
              );
            }
          }
        },
        () => {
          onBumpPending(-toSend);
        },
      );
    }
  };

  const handleClick = () => {
    onBumpPending(1);
    bufferRef.current += 1;
    if (timerRef.current === null) {
      timerRef.current = setTimeout(flushBatch, BATCH_WINDOW_MS);
    }
    const angle = Math.random() * Math.PI * 2;
    const radius = 30 + Math.random() * 60;
    spawn(
      `+${formatNumber(clickPower)}`,
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.repeat && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
    }
  };

  if (!ready) {
    return <div className="cookie-app flex flex-col items-center gap-4">Loading...</div>;
  }

  return (
    <div className="cookie-app flex flex-col items-center gap-4">
      <p
        className="count m-0 max-w-full text-[clamp(2.5rem,8vw,4.5rem)] font-bold leading-none text-accent tabular-nums [overflow-wrap:anywhere]"
        style={{ textShadow: "0 4px 0 rgba(0, 0, 0, 0.35)" }}
        data-testid="count"
      >
        {formatNumber(displayCount)}
      </p>
      <p className="count-sub m-0 mt-1 text-[0.85rem] uppercase tracking-[0.04em] text-muted">
        grown by everyone
      </p>
      <div className="cookie-stage relative flex items-center justify-center">
        <CookieButton
          pulsing={pulsing}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
        />
        {popups.map((p) => (
          <Popup
            key={p.id}
            x={p.x}
            y={p.y}
            label={p.label}
            color={p.color}
            variant={p.variant}
          />
        ))}
      </div>
    </div>
  );
}
