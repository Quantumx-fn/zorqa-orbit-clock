export type OrbitClass = "LEO" | "MEO" | "GEO" | "HEO";
export type Tier = "A" | "B" | "C" | "P";

/** An end of mission announced by the operator, which replaces the modelled estimate. */
export interface PlannedEnd {
  name: string;
  low: number;
  mid: number;
  high: number;
  basis: string;
  source: string;
}

/** One active satellite as used by the site. Years are decimal years, for example 2031.4. */
export interface Satellite {
  id: number;
  name: string;
  cospar: string;
  status: string;
  country: string;
  countryName: string;
  operator: string;
  purpose: string;
  constellation: string;
  orbit: OrbitClass;
  perigeeKm: number;
  apogeeKm: number;
  inclination: number;
  launch: string;
  massKg: number | null;
  lifeClass: string;
  tier: Tier;
  lifeYears: number;
  low: number;
  mid: number;
  high: number;
}

/** Compact on-disk form: field names once, then one array per satellite. */
export interface CompactTable<T extends string = string> {
  fields: T[];
  rows: (string | number | null)[][];
}

export interface CatalogFile extends CompactTable {
  generated: string;
}

export interface ScenarioCount {
  mid: number;
  low: number;
  high: number;
}

export interface CounterFile {
  generated: string;
  activePayloads: number;
  scenarios: Record<string, ScenarioCount>;
  series: { year: number; mid: number; low: number; high: number }[];
  byOrbit: Record<string, Record<string, number>>;
  byPurpose: Record<string, Record<string, number>>;
  byCountry: Record<string, { name: string; total: number; counts: Record<string, number> }>;
  byLaunchYear: { year: number; launched: number; beyond2035: number }[];
}

export interface LifeClassRule {
  id: string;
  label: string;
  years: number;
  match: {
    constellation?: string[];
    orbit?: OrbitClass[];
    purpose?: string[];
    massMaxKg?: number;
  };
}

export interface LifetimesConfig {
  range: { low: number; high: number };
  pastDesignLife: { midYears: number; highYears: number };
  decayCaps: { perigeeBelowKm: number; years: number }[];
  classes: LifeClassRule[];
}

export interface Scenario {
  year: number;
  label: string;
  short: string;
  why: string;
  source: string;
}

export interface TimelineEntry {
  date: string;
  category: "standards" | "policy" | "missions" | "research" | "industry";
  status: "confirmed" | "planned" | "reported";
  title: string;
  summary: string;
  source: string;
}

export interface LaunchItem {
  id: string;
  name: string;
  net: string;
  status: string;
  provider: string;
  rocket: string;
  pad: string;
  mission: string;
  missionType: string;
  orbit: string;
  description: string;
  image: string | null;
  lifeClass: string | null;
  expectedUntil: { low: number; high: number } | null;
}

export interface LaunchesFile {
  generated: string;
  upcoming: LaunchItem[];
  recent: LaunchItem[];
}

export interface GroundStation {
  id: number;
  name: string;
  lat: number;
  lng: number;
  observations: number | null;
  lastSeen: string | null;
}

export interface GroundObservation {
  id: number;
  start: string;
  end: string;
  noradId: number | null;
  satellite: string;
  station: string;
  frequencyHz: number | null;
  mode: string;
  waterfall: string | null;
  url: string;
}

export interface GroundFile {
  generated: string | null;
  available: boolean;
  stations: GroundStation[];
  observations: GroundObservation[];
}

export interface MetaFile {
  generated: string;
  updated: Record<string, string | null>;
  counts: Record<string, number>;
}
