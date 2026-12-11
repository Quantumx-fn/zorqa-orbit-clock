import type { LifeClassRule, OrbitClass } from "./types";

export interface ConstellationRule {
  name: string;
  pattern: string;
}

export function makeConstellationMatcher(rules: ConstellationRule[]) {
  const compiled = rules.map((r) => ({ name: r.name, re: new RegExp(r.pattern, "i") }));
  return (objectName: string): string => {
    for (const c of compiled) if (c.re.test(objectName)) return c.name;
    return "";
  };
}

/** GCAT categories carry flags such as ? and *. Strip them, then try the full code, then the first part. */
export function purposeFromCategory(category: string, map: Record<string, string>): string {
  const clean = (category || "").replace(/[?*]/g, "").trim();
  if (!clean || clean === "-") return "other";
  if (map[clean]) return map[clean];
  const first = clean.split("/")[0];
  return map[first] ?? "other";
}

export interface ClassInput {
  constellation: string;
  orbit: OrbitClass;
  purpose: string;
  massKg: number | null;
}

/** First rule whose every condition matches. An empty match is the catch all. */
export function lifeClass(sat: ClassInput, rules: LifeClassRule[]): LifeClassRule {
  for (const r of rules) {
    const m = r.match;
    if (m.constellation && !m.constellation.includes(sat.constellation)) continue;
    if (m.orbit && !m.orbit.includes(sat.orbit)) continue;
    if (m.purpose && !m.purpose.includes(sat.purpose)) continue;
    if (m.massMaxKg !== undefined && !(sat.massKg !== null && sat.massKg > 0 && sat.massKg < m.massMaxKg)) continue;
    return r;
  }
  return rules[rules.length - 1];
}
