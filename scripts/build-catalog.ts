/**
 * Joins CelesTrak SATCAT, GCAT and CelesTrak orbits into the site's catalog and orbit files.
 * Only active payloads orbiting Earth are kept. Each gets an orbit class, purpose,
 * constellation, operator and an end of life estimate.
 */
import fs from "node:fs";
import path from "node:path";
import { makeConstellationMatcher, lifeClass, purposeFromCategory, type ConstellationRule } from "../lib/classify";
import { toCompact } from "../lib/compact";
import { COUNTED_STATUS } from "../lib/counter";
import { applyPlannedEnd, decimalYear, decimalYearFromIso, estimateLife } from "../lib/lifetime";
import { orbitClass } from "../lib/orbit";
import type { LifetimesConfig, PlannedEnd, Satellite } from "../lib/types";
import { CACHE_DIR, PUBLIC_DATA, config, log, parseCsv, parseGcatTsv, writeJson } from "./lib/util";

const PROPELLED = new Set([
  "Starlink", "OneWeb", "Kuiper", "Qianfan", "Guowang", "Iridium", "Globalstar", "GPS", "Galileo", "GLONASS", "BeiDou", "O3b",
]);

const read = (f: string) => {
  const p = path.join(CACHE_DIR, f);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
};

function num(v: string | undefined): number | null {
  if (v === undefined) return null;
  const n = parseFloat(v.replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function main() {
  const satcatText = read("satcat.csv");
  if (!satcatText) throw new Error("No satcat.csv in data/cache. Run npm run data:fetch first.");

  const lifetimes = config<LifetimesConfig>("lifetimes.json");
  const classify = config<{
    constellations: ConstellationRule[];
    purposeByCategory: Record<string, string>;
  }>("classify.json");
  const countries = config<{ names: Record<string, string> }>("countries.json").names;
  const ucs = config<Record<string, number>>("ucs-lifetimes.json");
  const planned = config<Record<string, PlannedEnd>>("planned-ends.json");
  const matchConstellation = makeConstellationMatcher(classify.constellations);

  // GCAT joins: satcat by NORAD number, psatcat by JCAT, orgs by code.
  const gcatByNorad = new Map<number, Record<string, string>>();
  for (const r of parseGcatTsv(read("gcat-satcat.tsv") || "#\n")) {
    const n = parseInt(r.Satcat, 10);
    if (n > 0) gcatByNorad.set(n, r);
  }
  const psatByJcat = new Map<string, Record<string, string>>();
  for (const r of parseGcatTsv(read("gcat-psatcat.tsv") || "#\n")) psatByJcat.set(r.JCAT, r);
  const orgName = new Map<string, string>();
  for (const r of parseGcatTsv(read("gcat-orgs.tsv") || "#\n")) orgName.set(r.Code, r.ShortName || r.Name || r.Code);

  const now = decimalYear(new Date());
  const sats: Satellite[] = [];

  for (const r of parseCsv(satcatText)) {
    if (r.OBJECT_TYPE !== "PAY") continue;
    if (!COUNTED_STATUS.has(r.OPS_STATUS_CODE)) continue;
    if (r.DECAY_DATE) continue;
    if (r.ORBIT_CENTER && r.ORBIT_CENTER !== "EA") continue;

    const id = parseInt(r.NORAD_CAT_ID, 10);
    const perigee = num(r.PERIGEE) ?? 0;
    const apogee = num(r.APOGEE) ?? 0;
    if (!perigee && !apogee) continue;

    const g = gcatByNorad.get(id);
    const p = g ? psatByJcat.get(g.JCAT) : undefined;
    const orbit = orbitClass(perigee, apogee);
    const constellation = matchConstellation(r.OBJECT_NAME);
    const purpose = purposeFromCategory(p?.Category ?? "", classify.purposeByCategory);
    const massKg = num(g?.Mass) ?? null;
    const operatorCode = g?.Owner ?? "";
    const rule = lifeClass({ constellation, orbit, purpose, massKg }, lifetimes.classes);

    const launchYear = decimalYearFromIso(r.LAUNCH_DATE);
    if (!Number.isFinite(launchYear)) continue;

    const modelled = estimateLife(
      {
        launchYear,
        status: r.OPS_STATUS_CODE,
        perigeeKm: perigee,
        // Constellations with thrusters start low and raise their orbit, and GCAT may not flag new ones yet.
        hasPropulsion: p?.Mvr === "M" || PROPELLED.has(constellation) || orbit !== "LEO",
        publishedYears: ucs[String(id)] ?? null,
        classYears: rule.years,
      },
      lifetimes,
      now,
    );
    const life = applyPlannedEnd(modelled, planned[String(id)], now);

    sats.push({
      id,
      name: r.OBJECT_NAME,
      cospar: r.OBJECT_ID,
      status: r.OPS_STATUS_CODE,
      country: r.OWNER,
      countryName: countries[r.OWNER] ?? r.OWNER,
      operator: orgName.get(operatorCode) ?? operatorCode,
      purpose,
      constellation,
      orbit,
      perigeeKm: perigee,
      apogeeKm: apogee,
      inclination: num(r.INCLINATION) ?? 0,
      launch: r.LAUNCH_DATE,
      massKg,
      lifeClass: rule.id,
      tier: life.tier,
      lifeYears: life.years,
      low: life.low,
      mid: life.mid,
      high: life.high,
    });
  }

  const fields: (keyof Satellite)[] = [
    "id", "name", "cospar", "status", "country", "countryName", "operator", "purpose", "constellation",
    "orbit", "perigeeKm", "apogeeKm", "inclination", "launch", "massKg", "lifeClass", "tier",
    "lifeYears", "low", "mid", "high",
  ];
  const generated = new Date().toISOString();
  writeJson(path.join(PUBLIC_DATA, "catalog.json"), { generated, ...toCompact(sats as never, fields as never) });

  // Orbits for the globe, only for satellites in the catalog.
  const ids = new Set(sats.map((s) => s.id));
  const gpText = read("gp.json");
  let orbitCount = 0;
  if (gpText) {
    const gp = JSON.parse(gpText) as Record<string, unknown>[];
    const ommFields = [
      "NORAD_CAT_ID", "OBJECT_NAME", "OBJECT_ID", "EPOCH", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION",
      "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY", "BSTAR", "MEAN_MOTION_DOT", "MEAN_MOTION_DDOT",
      "ELEMENT_SET_NO", "REV_AT_EPOCH", "CLASSIFICATION_TYPE", "EPHEMERIS_TYPE",
    ];
    const kept = gp.filter((o) => ids.has(Number(o.NORAD_CAT_ID)));
    orbitCount = kept.length;
    writeJson(path.join(PUBLIC_DATA, "orbits.json"), { generated, ...toCompact(kept as never, ommFields as never) });
  } else {
    log("catalog: no gp.json yet, orbits.json not written");
  }

  const tiers = sats.reduce<Record<string, number>>((a, s) => ((a[s.tier] = (a[s.tier] ?? 0) + 1), a), {});
  log(`catalog: ${sats.length} active payloads, ${orbitCount} with orbits, tiers ${JSON.stringify(tiers)}`);
}

main();
