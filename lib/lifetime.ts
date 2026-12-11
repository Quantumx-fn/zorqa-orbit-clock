import type { LifetimesConfig, PlannedEnd, Tier } from "./types";

export interface LifeInput {
  /** Launch as a decimal year, for example 2024.37 */
  launchYear: number;
  status: string;
  perigeeKm: number;
  hasPropulsion: boolean;
  /** Published design life in years (tier A), if known */
  publishedYears?: number | null;
  /** Class default design life in years (tier B) */
  classYears: number;
}

export interface Life {
  tier: Tier;
  years: number;
  low: number;
  mid: number;
  high: number;
}

/** Decimal year for a date, for example 1 July 2026 is about 2026.5 */
export function decimalYear(d: Date): number {
  const y = d.getUTCFullYear();
  const start = Date.UTC(y, 0, 1);
  const end = Date.UTC(y + 1, 0, 1);
  return y + (d.getTime() - start) / (end - start);
}

/** Parse YYYY-MM-DD to a decimal year. Returns NaN when the date is missing or invalid. */
export function decimalYearFromIso(iso: string): number {
  if (!iso) return NaN;
  const d = new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso);
  return Number.isNaN(d.getTime()) ? NaN : decimalYear(d);
}

/** Natural decay cap for satellites without propulsion, based on perigee altitude. */
export function decayCapYears(perigeeKm: number, cfg: LifetimesConfig): number | null {
  for (const c of cfg.decayCaps) if (perigeeKm < c.perigeeBelowKm) return c.years;
  return null;
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Apply an announced end of mission (tier P). The announced dates win over the model,
 * but nothing is placed before today.
 */
export function applyPlannedEnd(life: Life, planned: PlannedEnd | undefined, now: number): Life {
  if (!planned) return life;
  const low = Math.max(planned.low, now);
  const mid = Math.max(planned.mid, low);
  const high = Math.max(planned.high, mid);
  return { ...life, tier: "P", low: round(low), mid: round(mid), high: round(high) };
}

/**
 * End of life estimate.
 * Tier A uses a published design life, tier B a class default, tier C the natural decay cap.
 * Low and high are a range around the design life, because many satellites outlast it.
 * A satellite that is still flying but already past its estimate is given a short extension.
 */
export function estimateLife(sat: LifeInput, cfg: LifetimesConfig, now: number): Life {
  let tier: Tier = sat.publishedYears && sat.publishedYears > 0 ? "A" : "B";
  let years = tier === "A" ? (sat.publishedYears as number) : sat.classYears;

  const cap = sat.hasPropulsion ? null : decayCapYears(sat.perigeeKm, cfg);
  if (cap !== null && cap < years) {
    years = cap;
    tier = "C";
  }

  let low = sat.launchYear + years * cfg.range.low;
  let mid = sat.launchYear + years;
  let high = sat.launchYear + years * cfg.range.high;

  if (sat.status === "X" || mid < now) {
    mid = now + cfg.pastDesignLife.midYears;
    high = Math.max(high, now + cfg.pastDesignLife.highYears);
    low = now;
  }

  low = Math.max(low, now);
  mid = Math.max(mid, low);
  high = Math.max(high, mid);

  return { tier, years, low: round(low), mid: round(mid), high: round(high) };
}
