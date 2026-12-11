/**
 * Upcoming and recent launches from Launch Library 2 (The Space Devs).
 * The free tier allows 15 requests an hour, so this makes two calls and only from the scheduled job.
 * Images are not used because many carry unknown licences.
 */
import path from "node:path";
import { makeConstellationMatcher, type ConstellationRule } from "../lib/classify";
import { decimalYearFromIso } from "../lib/lifetime";
import type { LaunchItem, LaunchesFile, LifetimesConfig } from "../lib/types";
import { PUBLIC_DATA, config, fetchText, force, hoursSince, log, readJson, setState, writeJson } from "./lib/util";

const API = "https://ll.thespacedevs.com/2.3.0/launches";

interface LL2Launch {
  id: string;
  name: string;
  net: string;
  status?: { abbrev?: string };
  launch_service_provider?: { name?: string };
  rocket?: { configuration?: { full_name?: string; name?: string } };
  pad?: { name?: string; location?: { name?: string } };
  mission?: { name?: string; type?: string; description?: string; orbit?: { abbrev?: string } } | null;
}

/** Rough life class for a launch, from its name, orbit and mission type. Null when the payload leaves Earth orbit or is crewed. */
function launchLifeYears(l: LL2Launch, lifetimes: LifetimesConfig, constellation: string): { id: string; years: number } | null {
  const byId = (id: string) => {
    const c = lifetimes.classes.find((x) => x.id === id);
    return c ? { id: c.id, years: c.years } : null;
  };
  if (["Starlink", "OneWeb", "Kuiper", "Qianfan", "Guowang"].includes(constellation)) return byId("leo-broadband");
  const orbit = (l.mission?.orbit?.abbrev ?? "").toUpperCase();
  const type = (l.mission?.type ?? "").toLowerCase();
  if (/human|tourism|resupply|test flight/.test(type)) return null;
  const beyondEarthOrbit = ["TLI", "LO", "HELIO", "MARS", "L1", "L2", "SUB", "BEYOND"];
  if (beyondEarthOrbit.some((o) => orbit.startsWith(o))) return null;
  if (orbit === "GTO" || orbit === "GEO" || orbit === "GSO") return byId(type.includes("communications") ? "geo-comms" : "geo-other");
  if (orbit === "MEO") return byId(type.includes("navigation") ? "meo-navigation" : "meo-other");
  if (orbit === "LEO" || orbit === "SSO" || orbit === "VLEO" || orbit === "PO") {
    if (type.includes("earth science") || type.includes("government")) return byId("leo-eo-large");
    if (type.includes("communications")) return byId("leo-comms-other");
    return byId("unknown");
  }
  return byId("unknown");
}

function mapLaunch(l: LL2Launch, lifetimes: LifetimesConfig, match: (n: string) => string): LaunchItem {
  const missionName = l.mission?.name ?? "";
  const constellation = match(missionName) || match(l.name.split("|").pop()?.trim() ?? "");
  const lc = launchLifeYears(l, lifetimes, constellation);
  const y = decimalYearFromIso(l.net);
  return {
    id: l.id,
    name: l.name,
    net: l.net,
    status: l.status?.abbrev ?? "",
    provider: l.launch_service_provider?.name ?? "",
    rocket: l.rocket?.configuration?.full_name ?? l.rocket?.configuration?.name ?? "",
    pad: [l.pad?.name, l.pad?.location?.name].filter(Boolean).join(", "),
    mission: missionName,
    missionType: l.mission?.type ?? "",
    orbit: l.mission?.orbit?.abbrev ?? "",
    description: (l.mission?.description ?? "").slice(0, 400),
    image: null,
    lifeClass: lc?.id ?? null,
    expectedUntil:
      lc && Number.isFinite(y)
        ? { low: Math.round((y + lc.years * lifetimes.range.low) * 10) / 10, high: Math.round((y + lc.years * lifetimes.range.high) * 10) / 10 }
        : null,
  };
}

async function main() {
  const out = path.join(PUBLIC_DATA, "launches.json");
  const prev = readJson<LaunchesFile | null>(out, null);
  if (!force && prev && hoursSince("launches") < 1) {
    log("launches: fetched under an hour ago, skipping");
    return;
  }
  const lifetimes = config<LifetimesConfig>("lifetimes.json");
  const match = makeConstellationMatcher(config<{ constellations: ConstellationRule[] }>("classify.json").constellations);

  try {
    const [up, past] = await Promise.all([
      fetchText(`${API}/upcoming/?limit=40&mode=normal`, 60_000),
      fetchText(`${API}/previous/?limit=20&mode=normal`, 60_000),
    ]);
    if (up.status !== 200 || past.status !== 200) {
      log(`launches: API returned ${up.status} and ${past.status}, keeping previous file`);
      return;
    }
    const upcoming = (JSON.parse(up.text).results as LL2Launch[]).map((l) => mapLaunch(l, lifetimes, match));
    const recent = (JSON.parse(past.text).results as LL2Launch[]).map((l) => mapLaunch(l, lifetimes, match));
    const file: LaunchesFile = { generated: new Date().toISOString(), upcoming, recent };
    writeJson(out, file);
    setState("launches");
    log(`launches: ${upcoming.length} upcoming, ${recent.length} recent`);
  } catch (e) {
    log(`launches: failed (${(e as Error).message}), keeping previous file`);
    if (!prev) writeJson(out, { generated: new Date().toISOString(), upcoming: [], recent: [] } satisfies LaunchesFile);
  }
}

main();
