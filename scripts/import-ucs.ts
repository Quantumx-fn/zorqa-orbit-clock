/**
 * One time import of published design lifetimes from the UCS Satellite Database.
 * Download the tab separated text version from https://www.ucsusa.org/resources/satellite-database
 * and run:  npx tsx scripts/import-ucs.ts path/to/UCS-Satellite-Database.txt
 * Writes config/ucs-lifetimes.json as { "<NORAD id>": years }.
 */
import fs from "node:fs";
import path from "node:path";
import { CONFIG_DIR, log } from "./lib/util";

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: npx tsx scripts/import-ucs.ts <UCS tab separated file>");
    process.exit(1);
  }
  const text = fs.readFileSync(file, "latin1");
  const lines = text.split(/\r?\n/).filter(Boolean);
  const header = lines[0].split("\t").map((h) => h.trim());
  const iNorad = header.findIndex((h) => /^NORAD/i.test(h));
  const iLife = header.findIndex((h) => /^Expected Lifetime/i.test(h));
  if (iNorad < 0 || iLife < 0) throw new Error("Could not find NORAD or Expected Lifetime columns");

  const out: Record<string, number> = {};
  for (const line of lines.slice(1)) {
    const p = line.split("\t");
    const id = parseInt(p[iNorad], 10);
    const years = parseFloat((p[iLife] || "").replace(/[^0-9.]/g, ""));
    if (id > 0 && years > 0 && years < 40) out[String(id)] = years;
  }
  fs.writeFileSync(path.join(CONFIG_DIR, "ucs-lifetimes.json"), JSON.stringify(out, null, 1));
  log(`ucs: ${Object.keys(out).length} published lifetimes written to config/ucs-lifetimes.json`);
}

main();
