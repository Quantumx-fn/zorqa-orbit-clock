import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { lifeClass, makeConstellationMatcher, purposeFromCategory } from "../lib/classify";
import type { LifetimesConfig } from "../lib/types";

const classify = JSON.parse(fs.readFileSync("config/classify.json", "utf8"));
const lt = JSON.parse(fs.readFileSync("config/lifetimes.json", "utf8")) as LifetimesConfig;
const match = makeConstellationMatcher(classify.constellations);

describe("constellations", () => {
  it("matches the big constellations by name", () => {
    expect(match("STARLINK-31234")).toBe("Starlink");
    expect(match("ONEWEB-0612")).toBe("OneWeb");
    expect(match("IRIDIUM 180")).toBe("Iridium");
    expect(match("NAVSTAR 81 (USA 319)")).toBe("GPS");
  });
  it("returns empty for everything else", () => {
    expect(match("SENTINEL-2C")).toBe("");
  });
});

describe("purposeFromCategory", () => {
  it("strips flags and falls back to the first part", () => {
    expect(purposeFromCategory("COM", classify.purposeByCategory)).toBe("communications");
    expect(purposeFromCategory("COM?", classify.purposeByCategory)).toBe("communications");
    expect(purposeFromCategory("NAV/COM", classify.purposeByCategory)).toBe("navigation");
    expect(purposeFromCategory("", classify.purposeByCategory)).toBe("other");
    expect(purposeFromCategory("ZZZ", classify.purposeByCategory)).toBe("other");
  });
});

describe("lifeClass", () => {
  const c = (o: Partial<Parameters<typeof lifeClass>[0]>) =>
    lifeClass({ constellation: "", orbit: "LEO", purpose: "other", massKg: null, ...o }, lt.classes).id;

  it("puts Starlink in LEO broadband", () => {
    expect(c({ constellation: "Starlink", purpose: "communications", massKg: 800 })).toBe("leo-broadband");
  });
  it("puts tiny satellites in the CubeSat class", () => {
    expect(c({ purpose: "earth-observation", massKg: 5 })).toBe("cubesat");
  });
  it("puts GEO communications in the long lived class", () => {
    expect(c({ orbit: "GEO", purpose: "communications", massKg: 5000 })).toBe("geo-comms");
  });
  it("puts GPS in MEO navigation", () => {
    expect(c({ orbit: "MEO", constellation: "GPS", purpose: "navigation", massKg: 2000 })).toBe("meo-navigation");
  });
  it("always returns a class", () => {
    expect(c({ orbit: "HEO", purpose: "other" })).toBeTruthy();
  });
});
