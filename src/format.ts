const UNITS: readonly { v: number; s: string }[] = [
  { v: 1e12, s: "T" },
  { v: 1e9, s: "B" },
  { v: 1e6, s: "M" },
];

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);

  if (abs < 1000) {
    if (Number.isInteger(abs)) return sign + abs.toString();
    return sign + abs.toString();
  }

  if (abs < 1_000_000) {
    return sign + Math.floor(abs).toLocaleString("en-US");
  }

  if (abs >= 1e15) {
    return sign + abs.toExponential(2);
  }

  for (const { v, s } of UNITS) {
    if (abs >= v) {
      const short = abs / v;
      const digits = short >= 100 ? 0 : short >= 10 ? 1 : 2;
      return sign + short.toFixed(digits) + s;
    }
  }

  return sign + abs.toString();
}
