import fs from "node:fs";
import path from "node:path";

/** Reads generated data at build time for statically rendered pages. Returns the fallback if the file is missing. */
export function readPublicData<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "data", name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function readConfig<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), "config", name), "utf8")) as T;
}
