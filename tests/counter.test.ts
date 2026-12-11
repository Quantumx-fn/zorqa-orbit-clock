import { describe, expect, it } from "vitest";
import { band, countForYear, groupCounts, seriesByYear } from "../lib/counter";

const sats = [
  { status: "+", low: 2028, mid: 2031, high: 2036, orbit: "GEO" },
  { status: "+", low: 2027, mid: 2029, high: 2032, orbit: "LEO" },
  { status: "P", low: 2033, mid: 2036, high: 2041, orbit: "MEO" },
  { status: "-", low: 2040, mid: 2045, high: 2050, orbit: "GEO" },
];

describe("countForYear", () => {
  it("counts satellites still flying on 1 January", () => {
    expect(countForYear(sats, 2030)).toEqual({ mid: 2, low: 1, high: 3 });
    expect(countForYear(sats, 2035)).toEqual({ mid: 1, low: 0, high: 2 });
  });
  it("ignores satellites that are not active", () => {
    expect(countForYear(sats, 2044).mid).toBe(0);
  });
});

describe("seriesByYear", () => {
  it("never rises over time", () => {
    const s = seriesByYear(sats, 2026, 2045);
    for (let i = 1; i < s.length; i++) expect(s[i].mid).toBeLessThanOrEqual(s[i - 1].mid);
    expect(s[0].year).toBe(2026);
    expect(s.at(-1)!.year).toBe(2045);
  });
});

describe("groupCounts", () => {
  it("counts totals and scenario years per group", () => {
    const g = groupCounts(sats, (s) => s.orbit, [2030, 2035]);
    expect(g.GEO).toEqual({ total: 1, "2030": 1 });
    expect(g.MEO).toEqual({ total: 1, "2030": 1, "2035": 1 });
    expect(g.LEO).toEqual({ total: 1 });
  });
});

describe("band", () => {
  it("splits into before, near and beyond", () => {
    expect(band(2031, 2030)).toBe("beyond");
    expect(band(2026, 2030)).toBe("near");
    expect(band(2020, 2030)).toBe("before");
  });
});
