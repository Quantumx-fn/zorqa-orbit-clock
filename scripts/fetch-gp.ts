/**
 * Orbits for all active objects from CelesTrak, in OMM JSON.
 * CelesTrak updates this group every 2 hours and asks clients not to download it more often,
 * so we skip if the last successful fetch was under 2 hours ago, and keep the old file
 * if CelesTrak replies that nothing has changed.
 */
import fs from "node:fs";
import path from "node:path";
import { CACHE_DIR, ensureDirs, fetchText, force, hoursSince, log, setState } from "./lib/util";

const URL_GP = "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json";

async function main() {
  ensureDirs();
  const out = path.join(CACHE_DIR, "gp.json");
  if (!force && fs.existsSync(out) && hoursSince("gp") < 2) {
    log("gp: fetched under 2 hours ago, skipping");
    return;
  }
  const { status, text } = await fetchText(URL_GP);
  const body = text.trim();
  if (status !== 200 || !body.startsWith("[")) {
    log(`gp: no new data (${status}) ${body.slice(0, 120).replace(/\s+/g, " ")}`);
    return;
  }
  const list = JSON.parse(body) as unknown[];
  if (list.length < 1000) throw new Error(`gp: only ${list.length} objects, refusing to overwrite`);
  fs.writeFileSync(out, body);
  setState("gp");
  log(`gp: saved ${list.length} objects`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
