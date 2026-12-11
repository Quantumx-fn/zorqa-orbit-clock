import fs from "node:fs";
import path from "node:path";

export const ROOT = process.cwd();
export const CACHE_DIR = path.join(ROOT, "data", "cache");
export const PUBLIC_DATA = path.join(ROOT, "public", "data");
export const CONFIG_DIR = path.join(ROOT, "config");

const UA = "zorqa-orbit-clock/1.0 (+https://orbit.zorqa.space)";

export function ensureDirs() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_DATA, "history"), { recursive: true });
}

export async function fetchText(url: string, timeoutMs = 120_000): Promise<{ status: number; text: string }> {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(timeoutMs) });
  return { status: res.status, text: await res.text() };
}

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
}

export function config<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(CONFIG_DIR, name), "utf8")) as T;
}

/** Small state file in the cache so scheduled runs can respect each source's refresh rate. */
const STATE_FILE = () => path.join(CACHE_DIR, "state.json");
export function getState(): Record<string, string> {
  return readJson(STATE_FILE(), {} as Record<string, string>);
}
export function setState(key: string, iso = new Date().toISOString()) {
  const s = getState();
  s[key] = iso;
  writeJson(STATE_FILE(), s);
}
export function hoursSince(key: string): number {
  const iso = getState()[key];
  if (!iso) return Infinity;
  return (Date.now() - new Date(iso).getTime()) / 3_600_000;
}

export const force = process.argv.includes("--force");

/** RFC 4180 CSV parser, enough for CelesTrak files. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.length > 1 || r[0]);
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** GCAT TSV. The first line starts with # and holds the column names, other # lines are comments. */
export function parseGcatTsv(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/);
  const header = lines[0].replace(/^#/, "").split("\t").map((h) => h.trim());
  const out: Record<string, string>[] = [];
  for (const line of lines.slice(1)) {
    if (!line || line.startsWith("#")) continue;
    const parts = line.split("\t");
    const o: Record<string, string> = {};
    for (let i = 0; i < header.length; i++) o[header[i]] = (parts[i] ?? "").trim();
    out.push(o);
  }
  return out;
}

export function log(msg: string) {
  console.log(`[${new Date().toISOString()}] ${msg}`);
}
