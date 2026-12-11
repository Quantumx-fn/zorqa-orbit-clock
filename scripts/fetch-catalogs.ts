/**
 * Satellite catalogues.
 * CelesTrak SATCAT once a day. GCAT (Jonathan McDowell) satcat, psatcat and orgs once a week.
 */
import fs from "node:fs";
import path from "node:path";
import { CACHE_DIR, ensureDirs, fetchText, force, hoursSince, log, setState } from "./lib/util";

const SOURCES = [
  { key: "satcat", file: "satcat.csv", url: "https://celestrak.org/pub/satcat.csv", everyHours: 24, minBytes: 1_000_000 },
  {
    key: "gcat-satcat",
    file: "gcat-satcat.tsv",
    url: "https://planet4589.org/space/gcat/tsv/cat/satcat.tsv",
    everyHours: 24 * 7,
    minBytes: 1_000_000,
  },
  {
    key: "gcat-psatcat",
    file: "gcat-psatcat.tsv",
    url: "https://planet4589.org/space/gcat/tsv/cat/psatcat.tsv",
    everyHours: 24 * 7,
    minBytes: 500_000,
  },
  {
    key: "gcat-orgs",
    file: "gcat-orgs.tsv",
    url: "https://planet4589.org/space/gcat/tsv/tables/orgs.tsv",
    everyHours: 24 * 7,
    minBytes: 50_000,
  },
];

async function main() {
  ensureDirs();
  for (const s of SOURCES) {
    const out = path.join(CACHE_DIR, s.file);
    if (!force && fs.existsSync(out) && hoursSince(s.key) < s.everyHours) {
      log(`${s.key}: fresh enough, skipping`);
      continue;
    }
    try {
      const { status, text } = await fetchText(s.url, 300_000);
      if (status !== 200 || text.length < s.minBytes) {
        log(`${s.key}: unexpected response ${status}, ${text.length} bytes, keeping previous copy`);
        continue;
      }
      fs.writeFileSync(out, text);
      setState(s.key);
      log(`${s.key}: saved ${(text.length / 1e6).toFixed(1)} MB`);
    } catch (e) {
      log(`${s.key}: failed (${(e as Error).message}), keeping previous copy`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
