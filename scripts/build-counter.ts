/** Precomputes the numbers for the counter, the charts and the press page, and keeps a daily history file. */
import fs from "node:fs";
import path from "node:path";
import { fromCompact } from "../lib/compact";
import { countForYear, groupCounts, seriesByYear } from "../lib/counter";
import type { CatalogFile, CounterFile, Satellite, Scenario } from "../lib/types";
import { PUBLIC_DATA, config, log, readJson, writeJson } from "./lib/util";

function main() {
  const catalog = readJson<CatalogFile | null>(path.join(PUBLIC_DATA, "catalog.json"), null);
  if (!catalog) throw new Error("No catalog.json. Run npm run data:catalog first.");
  const sats = fromCompact<Satellite>(catalog);
  const scenarios = config<Scenario[]>("scenarios.json");
  const years = scenarios.map((s) => s.year);
  const thisYear = new Date().getUTCFullYear();

  const scenarioCounts: CounterFile["scenarios"] = {};
  for (const y of years) scenarioCounts[String(y)] = countForYear(sats, y);

  const byCountryRaw = groupCounts(sats, (s) => s.country, years);
  const names = new Map(sats.map((s) => [s.country, s.countryName]));
  const byCountry: CounterFile["byCountry"] = {};
  for (const [code, counts] of Object.entries(byCountryRaw)) {
    byCountry[code] = { name: names.get(code) ?? code, total: counts.total, counts };
  }

  const launchYears = new Map<number, { launched: number; beyond2035: number }>();
  for (const s of sats) {
    const y = parseInt(s.launch.slice(0, 4), 10);
    if (!(y > 1990)) continue;
    const e = launchYears.get(y) ?? { launched: 0, beyond2035: 0 };
    e.launched++;
    if (s.mid >= 2035) e.beyond2035++;
    launchYears.set(y, e);
  }

  const counter: CounterFile = {
    generated: new Date().toISOString(),
    activePayloads: sats.length,
    scenarios: scenarioCounts,
    series: seriesByYear(sats, thisYear, 2045),
    byOrbit: groupCounts(sats, (s) => s.orbit, years),
    byPurpose: groupCounts(sats, (s) => s.purpose, years),
    byCountry,
    byLaunchYear: [...launchYears.entries()].sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, ...v })),
  };
  writeJson(path.join(PUBLIC_DATA, "counter.json"), counter);

  // Small daily history so the counter's change over time can be charted later.
  const day = counter.generated.slice(0, 10);
  const histFile = path.join(PUBLIC_DATA, "history", `${day}.json`);
  writeJson(histFile, { date: day, activePayloads: counter.activePayloads, scenarios: counter.scenarios });
  const index = fs
    .readdirSync(path.join(PUBLIC_DATA, "history"))
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();
  writeJson(path.join(PUBLIC_DATA, "history", "index.json"), index.map((f) => f.replace(".json", "")));

  const s2035 = counter.scenarios["2035"];
  log(`counter: ${counter.activePayloads} active, still flying in 2035 mid ${s2035?.mid} (range ${s2035?.low} to ${s2035?.high})`);
}

main();
