import { useEffect, useState } from "react";
import type { Doc } from "../../convex/_generated/dataModel";
import { TICK_MS, countAt } from "../../convex/upgrades/accrual";
import { serverNow } from "../lib/serverClock";

type Counter = Pick<Doc<"counter">, "count" | "cachedCps" | "tickedAt">;

// The server stores the count as of `tickedAt`. This adds the passive income
// earned since then, advancing once per tick.
export function useLiveCounter<T extends Counter>(
  counter: T | null | undefined,
): T | null | undefined {
  const [now, setNow] = useState(serverNow);
  const tickedAt = counter?.tickedAt;
  const cps = counter?.cachedCps ?? 0;

  useEffect(() => {
    if (tickedAt === undefined || cps <= 0) return;
    let id: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const untilNextTick = TICK_MS - ((serverNow() - tickedAt) % TICK_MS);
      id = setTimeout(() => {
        setNow(serverNow());
        schedule();
      }, untilNextTick + 5);
    };
    schedule();
    return () => clearTimeout(id);
  }, [tickedAt, cps]);

  return counter && { ...counter, count: countAt(counter, cps, now) };
}
