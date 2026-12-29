let offsetMs = 0;

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function syncServerClock(serverTime: unknown, sentAt: number): void {
  if (typeof serverTime !== "number") return;
  offsetMs = serverTime - (sentAt + Date.now()) / 2;
}
