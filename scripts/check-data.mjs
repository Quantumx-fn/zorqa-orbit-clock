/**
 * Runs before `next build`. Stops the build when the generated data is missing or empty,
 * so a host that skips `npm run data` fails loudly instead of publishing a site full of zeros.
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "public", "data");
const need = ["catalog.json", "orbits.json", "counter.json", "meta.json", "launches.json", "timeline.json", "ground.json"];

const missing = need.filter((f) => !fs.existsSync(path.join(dir, f)));
if (missing.length) {
  console.error(`check-data: missing ${missing.join(", ")} in public/data. Run "npm run data" before "npm run build".`);
  process.exit(1);
}

const counter = JSON.parse(fs.readFileSync(path.join(dir, "counter.json"), "utf8"));
const meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8"));
if (!(counter.activePayloads > 0) || !(meta.counts?.orbits > 0)) {
  console.error("check-data: the generated data has no satellites. Check the fetch step output.");
  process.exit(1);
}

console.log(`check-data: ${counter.activePayloads} satellites, ${meta.counts.orbits} with orbits`);
