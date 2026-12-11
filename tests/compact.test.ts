import { describe, expect, it } from "vitest";
import { fromCompact, toCompact } from "../lib/compact";

describe("compact tables", () => {
  it("round trips", () => {
    const items = [
      { id: 1, name: "A", mass: null },
      { id: 2, name: "B", mass: 4 },
    ];
    const t = toCompact(items, ["id", "name", "mass"]);
    expect(t.rows).toEqual([[1, "A", null], [2, "B", 4]]);
    expect(fromCompact(t)).toEqual(items);
  });
});
