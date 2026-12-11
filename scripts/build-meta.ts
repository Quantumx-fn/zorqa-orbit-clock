/** Records when each dataset was last refreshed, for the footer and the Method page. */
import path from "node:path";
import type { CatalogFile, MetaFile } from "../lib/types";
import { PUBLIC_DATA, getState, readJson, writeJson, log } from "./lib/util";

function main() {
  const st = getState();
  const catalog = readJson<CatalogFile | null>(path.join(PUBLIC_DATA, "catalog.json"), null);
  const orbits = readJson<{ rows?: unknown[] } | null>(path.join(PUBLIC_DATA, "orbits.json"), null);
  const meta: MetaFile = {
    generated: new Date().toISOString(),
    updated: {
      orbits: st.gp ?? null,
      catalog: st.satcat ?? null,
      gcat: st["gcat-satcat"] ?? null,
      launches: st.launches ?? null,
      ground: st.ground ?? null,
    },
    counts: {
      satellites: catalog?.rows.length ?? 0,
      orbits: orbits?.rows?.length ?? 0,
    },
  };
  writeJson(path.join(PUBLIC_DATA, "meta.json"), meta);
  log(`meta: written`);
}

main();
