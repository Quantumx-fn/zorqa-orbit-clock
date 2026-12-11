/** Validates content/timeline.yaml and writes public/data/timeline.json, newest first. */
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import type { TimelineEntry } from "../lib/types";
import { PUBLIC_DATA, ROOT, log, writeJson } from "./lib/util";

const CATEGORIES = new Set(["standards", "policy", "missions", "research", "industry"]);
const STATUSES = new Set(["confirmed", "planned", "reported"]);

function main() {
  const raw = yaml.load(fs.readFileSync(path.join(ROOT, "content", "timeline.yaml"), "utf8")) as TimelineEntry[];
  const errors: string[] = [];
  raw.forEach((e, i) => {
    const where = `entry ${i + 1} (${e?.title ?? "untitled"})`;
    if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(e.date))) errors.push(`${where}: date must be YYYY, YYYY-MM or YYYY-MM-DD`);
    if (!CATEGORIES.has(e.category)) errors.push(`${where}: unknown category ${e.category}`);
    if (!STATUSES.has(e.status)) errors.push(`${where}: unknown status ${e.status}`);
    if (!e.title || !e.summary) errors.push(`${where}: title and summary are required`);
    if (e.status === "confirmed" && !/^https:\/\//.test(e.source ?? "")) errors.push(`${where}: confirmed entries need an https source`);
  });
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const entries = raw.map((e) => ({ ...e, date: String(e.date) })).sort((a, b) => b.date.localeCompare(a.date));
  writeJson(path.join(PUBLIC_DATA, "timeline.json"), { generated: new Date().toISOString(), entries });
  log(`timeline: ${entries.length} entries`);
}

main();
