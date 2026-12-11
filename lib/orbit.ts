import type { OrbitClass } from "./types";

/**
 * Orbit class from perigee and apogee altitude in km.
 * HEO for clearly eccentric orbits, LEO under 2,000 km, GEO near 35,786 km, MEO in between.
 */
export function orbitClass(perigeeKm: number, apogeeKm: number): OrbitClass {
  if (apogeeKm - perigeeKm > 5000) return "HEO";
  const mean = (perigeeKm + apogeeKm) / 2;
  if (mean < 2000) return "LEO";
  if (mean > 35000 && mean < 36600) return "GEO";
  return "MEO";
}

export const ORBIT_LABELS: Record<OrbitClass, string> = {
  LEO: "Low Earth orbit",
  MEO: "Medium Earth orbit",
  GEO: "Geostationary orbit",
  HEO: "Highly elliptical orbit",
};
