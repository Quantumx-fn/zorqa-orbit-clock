import type { Satellite } from "./types";

/**
 * Small satellite pictures in public/sats, white on transparent, 64 by 64.
 * The order here is the order of the cells in the globe's sprite atlas, so only append to it.
 */
export const SAT_ICONS = [
  "generic",
  "communications",
  "broadband",
  "navigation",
  "earth-observation",
  "weather",
  "science",
  "smallsat",
  "signals",
  "space-station",
] as const;

export type SatIcon = (typeof SAT_ICONS)[number];

/** Large low orbit broadband constellations, drawn as a flat satellite with one long wing. */
const BROADBAND = new Set(["Starlink", "OneWeb", "Kuiper", "Qianfan", "Guowang"]);

/** Below this launch mass a satellite is drawn as a small satellite (CubeSats and similar). */
const SMALLSAT_KG = 25;

export function iconFor(s: Pick<Satellite, "purpose" | "constellation" | "massKg">): SatIcon {
  if (s.purpose === "space-station") return "space-station";
  if (BROADBAND.has(s.constellation)) return "broadband";
  if (s.massKg !== null && s.massKg > 0 && s.massKg < SMALLSAT_KG) return "smallsat";
  switch (s.purpose) {
    case "communications":
    case "navigation":
    case "earth-observation":
    case "weather":
    case "science":
    case "signals":
      return s.purpose;
    case "technology":
      return "smallsat";
    default:
      return "generic";
  }
}

/** What each picture stands for, shown next to it in the satellite panel. */
export const ICON_LABELS: Record<SatIcon, string> = {
  generic: "Satellite",
  communications: "Communications satellite",
  broadband: "Broadband constellation satellite",
  navigation: "Navigation satellite",
  "earth-observation": "Earth observation satellite",
  weather: "Weather satellite",
  science: "Science satellite",
  smallsat: "Small satellite",
  signals: "Signals satellite",
  "space-station": "Space station",
};

export const iconIndex = (icon: SatIcon) => SAT_ICONS.indexOf(icon);
