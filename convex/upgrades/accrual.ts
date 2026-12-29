export const TICK_MS = 2000;

type Counter = { count: number; tickedAt?: number };

function completedTicks(counter: Counter, now: number): number {
  if (counter.tickedAt === undefined) return 0;
  return Math.max(0, Math.floor((now - counter.tickedAt) / TICK_MS));
}

// Passive income is derived from elapsed time, never written on a schedule.
// A periodic write makes Convex retain a new revision per farm per tick, even
// when nobody is playing, until the backend runs out of memory.
export function countAt(counter: Counter, cps: number, now: number): number {
  return counter.count + cps * completedTicks(counter, now);
}

// The partial tick is carried over in `tickedAt`, so frequent writes lose no
// income.
export function settle(
  counter: Counter,
  cps: number,
  now: number,
): { count: number; tickedAt: number } {
  return {
    count: countAt(counter, cps, now),
    tickedAt:
      counter.tickedAt === undefined
        ? now
        : counter.tickedAt + completedTicks(counter, now) * TICK_MS,
  };
}
