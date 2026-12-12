import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { SAT_ICONS, iconFor } from "../lib/icons";

const sat = (purpose: string, constellation = "", massKg: number | null = 1000) => ({ purpose, constellation, massKg });

describe("satellite icons", () => {
  it("has a picture for every icon", () => {
    for (const k of SAT_ICONS) expect(fs.existsSync(path.join("public", "sats", `${k}.svg`))).toBe(true);
  });

  it("picks the icon from constellation, size and purpose", () => {
    expect(iconFor(sat("communications", "Starlink"))).toBe("broadband");
    expect(iconFor(sat("space-station"))).toBe("space-station");
    expect(iconFor(sat("earth-observation", "Planet", 5))).toBe("smallsat");
    expect(iconFor(sat("navigation"))).toBe("navigation");
    expect(iconFor(sat("communications", "", null))).toBe("communications");
    expect(iconFor(sat("other"))).toBe("generic");
  });
});
