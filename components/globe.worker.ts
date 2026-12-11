/// <reference lib="webworker" />
import { eciToEcf, eciToGeodetic, gstime, json2satrec, propagate, type SatRec } from "satellite.js";

type OMMJsonObject = Parameters<typeof json2satrec>[0];

/**
 * Propagates every satellite with SGP4 off the main thread.
 *
 * In:  { type: "init", omms }                       once
 *      { type: "tick", time, focus }                every second; focus is a NORAD id or null
 *      { type: "track", id, time }                  when a satellite is selected
 * Out: { type: "ready", ids }
 *      { type: "positions", time, buf, live }       buf holds x,y,z per satellite in Earth radii, three.js axes
 *      { type: "track", id, buf }                   one full orbit, frozen in today's Earth frame
 *
 * three.js axes: x = ECF x, y = ECF z (north), z = minus ECF y. NaN means no position.
 */

const RE = 6371;
let recs: { id: number; rec: SatRec | null; minutes: number }[] = [];
const byId = new Map<number, number>();

type V3 = { x: number; y: number; z: number };
const toThree = (f: V3, out: Float32Array, i: number) => {
  out[i] = f.x / RE;
  out[i + 1] = f.z / RE;
  out[i + 2] = -f.y / RE;
};

function pv(rec: SatRec, date: Date) {
  try {
    const r = propagate(rec, date);
    const p = r?.position;
    const v = r?.velocity;
    if (p && typeof p === "object" && Number.isFinite(p.x)) return { p: p as V3, v: (v && typeof v === "object" ? v : null) as V3 | null };
  } catch {
    /* no position */
  }
  return null;
}

const post = (msg: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);

self.onmessage = (e: MessageEvent) => {
  const msg = e.data;

  if (msg.type === "init") {
    recs = (msg.omms as (OMMJsonObject & { MEAN_MOTION: number; NORAD_CAT_ID: number })[]).map((o, i) => {
      let rec: SatRec | null = null;
      try {
        rec = json2satrec(o);
      } catch {
        rec = null;
      }
      const id = Number(o.NORAD_CAT_ID);
      byId.set(id, i);
      return { id, rec, minutes: 1440 / (Number(o.MEAN_MOTION) || 15) };
    });
    post({ type: "ready", ids: recs.map((r) => r.id) });
    return;
  }

  if (msg.type === "tick") {
    const date = new Date(msg.time as number);
    const gmst = gstime(date);
    const buf = new Float32Array(recs.length * 3);
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i].rec;
      const s = r ? pv(r, date) : null;
      if (s) toThree(eciToEcf(s.p, gmst), buf, i * 3);
      else buf[i * 3] = buf[i * 3 + 1] = buf[i * 3 + 2] = NaN;
    }
    let live = null;
    const fi = msg.focus == null ? undefined : byId.get(msg.focus as number);
    if (fi !== undefined && recs[fi].rec) {
      const s = pv(recs[fi].rec!, date);
      if (s) {
        const g = eciToGeodetic(s.p, gmst);
        live = {
          id: recs[fi].id,
          lat: (g.latitude * 180) / Math.PI,
          lon: (g.longitude * 180) / Math.PI,
          altKm: g.height,
          speedKms: s.v ? Math.hypot(s.v.x, s.v.y, s.v.z) : null,
          periodMin: recs[fi].minutes,
        };
      }
    }
    post({ type: "positions", time: msg.time, buf, live }, [buf.buffer]);
    return;
  }

  if (msg.type === "track") {
    const i = byId.get(msg.id as number);
    if (i === undefined || !recs[i].rec) return;
    const now = new Date(msg.time as number);
    const gmst = gstime(now);
    const N = 240;
    const buf = new Float32Array((N + 1) * 3);
    const minutes = Math.min(recs[i].minutes, 1500);
    for (let k = 0; k <= N; k++) {
      const s = pv(recs[i].rec!, new Date(now.getTime() + ((k / N) * minutes - minutes / 2) * 60_000));
      if (s) toThree(eciToEcf(s.p, gmst), buf, k * 3);
      else buf[k * 3] = buf[k * 3 + 1] = buf[k * 3 + 2] = NaN;
    }
    post({ type: "track", id: msg.id, buf }, [buf.buffer]);
  }
};
