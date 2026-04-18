export const REEL_LENGTH = 28;
export const REEL_DURATIONS_MS = [1000, 1250, 1500] as const;
export const LONGEST_SPIN_MS = Math.max(...REEL_DURATIONS_MS);

export function buildStrip<T>(pool: readonly T[], final: T): T[] {
  const strip: T[] = [];
  for (let i = 0; i < REEL_LENGTH - 1; i++) {
    strip.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  strip.push(final);
  return strip;
}
