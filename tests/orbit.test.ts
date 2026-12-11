import { describe, expect, it } from "vitest";
import { orbitClass } from "../lib/orbit";

describe("orbitClass", () => {
  it("classifies the main regimes", () => {
    expect(orbitClass(540, 560)).toBe("LEO");
    expect(orbitClass(20180, 20200)).toBe("MEO");
    expect(orbitClass(35780, 35800)).toBe("GEO");
    expect(orbitClass(500, 39000)).toBe("HEO");
  });
});
