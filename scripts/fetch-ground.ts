/**
 * SatNOGS open ground station network: online stations and the latest good observations.
 * The station status filter is lower case (status=online). "Online" is rejected with HTTP 400.
 * Data is CC BY-SA 4.0. We only republish what SatNOGS already shows publicly.
 * If SatNOGS cannot be reached, the previous file is kept and the page says live data is unavailable.
 */
import path from "node:path";
import { fromCompact } from "../lib/compact";
import type { CatalogFile, GroundFile, GroundObservation, GroundStation, Satellite } from "../lib/types";
import { PUBLIC_DATA, fetchText, force, hoursSince, log, readJson, setState, writeJson } from "./lib/util";

const NETWORK = "https://network.satnogs.org";

type Raw = Record<string, unknown>;
const n = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : null);
const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

async function main() {
  const out = path.join(PUBLIC_DATA, "ground.json");
  const prev = readJson<GroundFile | null>(out, null);
  if (!force && prev?.available && hoursSince("ground") < 1) {
    log("ground: fetched under an hour ago, skipping");
    return;
  }

  const catalog = readJson<CatalogFile | null>(path.join(PUBLIC_DATA, "catalog.json"), null);
  const names = new Map<number, string>();
  if (catalog) for (const sat of fromCompact<Satellite>(catalog)) names.set(sat.id, sat.name);

  try {
    const [st, ob] = await Promise.all([
      fetchText(`${NETWORK}/api/stations/?format=json&status=online`, 240_000),
      fetchText(`${NETWORK}/api/observations/?format=json&status=good`, 120_000),
    ]);
    if (st.status !== 200 || ob.status !== 200) throw new Error(`HTTP ${st.status} and ${ob.status}`);

    const stationsRaw = JSON.parse(st.text) as Raw[];
    const stations: GroundStation[] = stationsRaw
      .filter((r) => !r.status || r.status === "Online")
      .map((r) => ({
        id: n(r.id) ?? 0,
        name: s(r.name),
        lat: n(r.lat) ?? NaN,
        lng: n(r.lng) ?? NaN,
        observations: n(r.observations),
        lastSeen: s(r.last_seen) || null,
      }))
      .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));

    const obsRaw = JSON.parse(ob.text) as Raw[] | { results?: Raw[] };
    const list = Array.isArray(obsRaw) ? obsRaw : (obsRaw.results ?? []);
    const observations: GroundObservation[] = list.slice(0, 40).map((r) => {
      const id = n(r.id) ?? 0;
      const norad = n(r.norad_cat_id);
      return {
        id,
        start: s(r.start),
        end: s(r.end),
        noradId: norad,
        satellite: (norad && names.get(norad)) || (norad ? `NORAD ${norad}` : "Unknown satellite"),
        station: s(r.station_name) || `Station ${s(r.ground_station)}`,
        frequencyHz: n(r.observation_frequency),
        mode: s(r.transmitter_mode),
        waterfall: s(r.waterfall) || null,
        url: `${NETWORK}/observations/${id}/`,
      };
    });

    const file: GroundFile = { generated: new Date().toISOString(), available: true, stations, observations };
    writeJson(out, file);
    setState("ground");
    log(`ground: ${stations.length} online stations, ${observations.length} observations`);
  } catch (e) {
    log(`ground: SatNOGS unavailable (${(e as Error).message}), keeping previous file`);
    if (!prev) writeJson(out, { generated: null, available: false, stations: [], observations: [] } satisfies GroundFile);
  }
}

main();
