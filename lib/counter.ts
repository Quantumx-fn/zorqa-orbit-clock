import type { ScenarioCount } from "./types";

/** Status codes counted as active: operational, partial, backup, spare, extended mission. */
export const COUNTED_STATUS = new Set(["+", "P", "B", "S", "X"]);

interface Countable {
  status: string;
  low: number;
  mid: number;
  high: number;
}

/** How many satellites are expected to still be flying on 1 January of the given year. */
export function countForYear<T extends Countable>(sats: T[], year: number): ScenarioCount {
  let mid = 0;
  let low = 0;
  let high = 0;
  for (const s of sats) {
    if (!COUNTED_STATUS.has(s.status)) continue;
    if (s.mid >= year) mid++;
    if (s.low >= year) low++;
    if (s.high >= year) high++;
  }
  return { mid, low, high };
}

export function seriesByYear<T extends Countable>(sats: T[], from: number, to: number) {
  const out: { year: number; mid: number; low: number; high: number }[] = [];
  for (let y = from; y <= to; y++) out.push({ year: y, ...countForYear(sats, y) });
  return out;
}

/** Counts per group for each scenario year. */
export function groupCounts<T extends Countable>(
  sats: T[],
  key: (s: T) => string,
  years: number[],
): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const s of sats) {
    if (!COUNTED_STATUS.has(s.status)) continue;
    const k = key(s) || "Unknown";
    out[k] ??= { total: 0 };
    out[k].total++;
    for (const y of years) if (s.mid >= y) out[k][String(y)] = (out[k][String(y)] ?? 0) + 1;
  }
  return out;
}

/** Colour band for the globe relative to the chosen scenario year. */
export function band(mid: number, scenarioYear: number): "before" | "near" | "beyond" {
  if (mid >= scenarioYear) return "beyond";
  if (mid >= scenarioYear - 5) return "near";
  return "before";
}
