import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { applyPlannedEnd, decayCapYears, decimalYear, estimateLife } from "../lib/lifetime";
import type { LifetimesConfig } from "../lib/types";

const cfg = JSON.parse(fs.readFileSync("config/lifetimes.json", "utf8")) as LifetimesConfig;
const NOW = 2026.94;

describe("decimalYear", () => {
  it("puts 1 January at the whole year", () => {
    expect(decimalYear(new Date(Date.UTC(2030, 0, 1)))).toBeCloseTo(2030, 5);
  });
  it("puts 1 July near the middle", () => {
    expect(decimalYear(new Date(Date.UTC(2026, 6, 1)))).toBeCloseTo(2026.5, 1);
  });
});

describe("decayCapYears", () => {
  it("caps very low orbits hardest", () => {
    expect(decayCapYears(300, cfg)).toBe(1);
    expect(decayCapYears(400, cfg)).toBe(3);
    expect(decayCapYears(500, cfg)).toBe(10);
  });
  it("does not cap higher orbits", () => {
    expect(decayCapYears(800, cfg)).toBeNull();
  });
});

describe("estimateLife", () => {
  const base = { launchYear: 2026, status: "+", perigeeKm: 800, hasPropulsion: true, classYears: 15 };

  it("uses the class default as tier B", () => {
    const l = estimateLife(base, cfg, NOW);
    expect(l.tier).toBe("B");
    expect(l.mid).toBeCloseTo(2041, 2);
    expect(l.low).toBeCloseTo(2026 + 15 * 0.75, 2);
    expect(l.high).toBeCloseTo(2026 + 15 * 1.5, 2);
  });

  it("prefers a published life as tier A", () => {
    const l = estimateLife({ ...base, publishedYears: 10 }, cfg, NOW);
    expect(l.tier).toBe("A");
    expect(l.mid).toBeCloseTo(2036, 2);
  });

  it("applies the decay cap only without propulsion", () => {
    const low = { ...base, perigeeKm: 380, classYears: 7 };
    expect(estimateLife(low, cfg, NOW).tier).toBe("B");
    const capped = estimateLife({ ...low, hasPropulsion: false }, cfg, NOW);
    expect(capped.tier).toBe("C");
    expect(capped.years).toBe(3);
  });

  it("gives satellites past design life a few more years", () => {
    const l = estimateLife({ ...base, launchYear: 2005, classYears: 12 }, cfg, NOW);
    expect(l.mid).toBeCloseTo(NOW + cfg.pastDesignLife.midYears, 1);
    expect(l.high).toBeGreaterThanOrEqual(NOW + cfg.pastDesignLife.highYears - 0.01);
    expect(l.low).toBeGreaterThanOrEqual(NOW - 0.01);
  });

  it("keeps low, mid and high in order", () => {
    for (const y of [1990, 2010, 2020, 2026]) {
      const l = estimateLife({ ...base, launchYear: y, classYears: 5 }, cfg, NOW);
      expect(l.low).toBeLessThanOrEqual(l.mid);
      expect(l.mid).toBeLessThanOrEqual(l.high);
    }
  });
});

describe("applyPlannedEnd", () => {
  const life = { tier: "B" as const, years: 7, low: 2026.94, mid: 2028, high: 2031 };
  const iss = { name: "ISS", low: 2030.75, mid: 2030.95, high: 2031.1, basis: "", source: "" };

  it("leaves the estimate alone when nothing is announced", () => {
    expect(applyPlannedEnd(life, undefined, NOW)).toEqual(life);
  });
  it("uses the announced dates as tier P", () => {
    const l = applyPlannedEnd(life, iss, NOW);
    expect(l.tier).toBe("P");
    expect(l.mid).toBeCloseTo(2030.95, 2);
    expect(l.low).toBeCloseTo(2030.75, 2);
  });
  it("never places an end before today", () => {
    const l = applyPlannedEnd(life, { ...iss, low: 2020, mid: 2021, high: 2022 }, NOW);
    expect(l.low).toBeCloseTo(NOW, 2);
    expect(l.mid).toBeGreaterThanOrEqual(l.low);
  });
});
