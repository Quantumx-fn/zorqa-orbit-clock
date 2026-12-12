"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Globe, BAND_COLORS, satIconStyle, type LiveReading } from "./Globe";
import { ICON_LABELS, iconFor } from "@/lib/icons";
import { YearBar } from "./YearBar";
import { ShareButton } from "./ShareButton";
import { BrandMark, NAV } from "./SiteHeader";
import { asset, fmt, rangeLabel, yearLabel } from "@/lib/format";
import { fromCompact } from "@/lib/compact";
import { countForYear, seriesByYear } from "@/lib/counter";
import type { CatalogFile, CounterFile, Satellite, Scenario } from "@/lib/types";

interface Props {
  counter: CounterFile | null;
  scenarios: Scenario[];
  classLabels: Record<string, { label: string; years: number }>;
  purposeLabels: Record<string, string>;
  thisYear: number;
}

const LAST_YEAR = 2045;

const ORBIT_NAMES: Record<string, string> = {
  LEO: "Low Earth orbit",
  MEO: "Medium Earth orbit",
  GEO: "Geostationary",
  HEO: "Highly elliptical",
};

const TIER_TEXT: Record<string, string> = {
  A: "Published design life",
  B: "Typical life for its class",
  C: "Limited by natural orbital decay",
  P: "Announced end of mission",
};

function latLabel(v: number) {
  return `${Math.abs(v).toFixed(2)}° ${v >= 0 ? "N" : "S"}`;
}
function lonLabel(v: number) {
  const x = ((v + 540) % 360) - 180;
  return `${Math.abs(x).toFixed(2)}° ${x >= 0 ? "E" : "W"}`;
}

export function HomeClient({ counter, scenarios, classLabels, purposeLabels, thisYear }: Props) {
  const [sats, setSats] = useState<Satellite[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [year, setYear] = useState(scenarios[0]?.year ?? 2030);
  const [navOpen, setNavOpen] = useState(false);
  const [orbit, setOrbit] = useState("");
  const [purpose, setPurpose] = useState("");
  const [country, setCountry] = useState("");
  const [constellation, setConstellation] = useState("");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [status, setStatus] = useState("Loading live orbits");
  const [reading, setReading] = useState<LiveReading | null>(null);
  const [urlReady, setUrlReady] = useState(false);
  const [copied, setCopied] = useState(false);

  // Links like /?sat=25544&year=2035 open straight onto a satellite and a year
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const y = parseInt(q.get("year") ?? "", 10);
    if (y >= thisYear && y <= LAST_YEAR) setYear(y);
    const id = parseInt(q.get("sat") ?? "", 10);
    if (id > 0) setSelectedId(id);
    setUrlReady(true);
  }, [thisYear]);

  // Keep the address bar in step, so copying it shares what is on screen
  useEffect(() => {
    if (!urlReady) return;
    const q = new URLSearchParams(window.location.search);
    if (selectedId === null) q.delete("sat");
    else q.set("sat", String(selectedId));
    if (year === (scenarios[0]?.year ?? 2030)) q.delete("year");
    else q.set("year", String(year));
    const qs = q.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash);
    setCopied(false);
  }, [urlReady, selectedId, year, scenarios]);

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };

  useEffect(() => {
    fetch(asset("/data/catalog.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((t: CatalogFile) => setSats(fromCompact<Satellite>(t)))
      .catch(() => setLoadError(true));
  }, []);

  const options = useMemo(() => {
    const countries = new Map<string, { name: string; n: number }>();
    const consts = new Map<string, number>();
    for (const s of sats) {
      const c = countries.get(s.country) ?? { name: s.countryName || s.country, n: 0 };
      c.n++;
      countries.set(s.country, c);
      if (s.constellation) consts.set(s.constellation, (consts.get(s.constellation) ?? 0) + 1);
    }
    return {
      countries: [...countries.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 40),
      constellations: [...consts.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [sats]);

  const filterCount = [orbit, purpose, country, constellation].filter(Boolean).length;
  const filtered = filterCount > 0;
  const { visible, subset } = useMemo(() => {
    if (!filtered) return { visible: null, subset: sats };
    const mask = new Uint8Array(sats.length);
    const out: Satellite[] = [];
    sats.forEach((s, i) => {
      if (orbit && s.orbit !== orbit) return;
      if (purpose && s.purpose !== purpose) return;
      if (country && s.country !== country) return;
      if (constellation === "none" ? s.constellation !== "" : constellation && s.constellation !== constellation) return;
      mask[i] = 1;
      out.push(s);
    });
    return { visible: mask, subset: out };
  }, [sats, filtered, orbit, purpose, country, constellation]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const starts: Satellite[] = [];
    const contains: Satellite[] = [];
    for (const s of sats) {
      const n = s.name.toLowerCase();
      if (String(s.id) === q || n.startsWith(q)) starts.push(s);
      else if (n.includes(q) || s.operator.toLowerCase().includes(q)) contains.push(s);
      if (starts.length >= 8) break;
    }
    return [...starts, ...contains].slice(0, 8);
  }, [sats, query]);

  const series = useMemo(
    () => (sats.length ? seriesByYear(subset, thisYear, LAST_YEAR) : (counter?.series ?? [])),
    [sats.length, subset, thisYear, counter],
  );
  const count = useMemo(() => {
    if (sats.length) return countForYear(subset, year);
    return counter?.scenarios[String(year)] ?? { mid: 0, low: 0, high: 0 };
  }, [sats.length, subset, year, counter]);

  const total = sats.length ? subset.length : (counter?.activePayloads ?? 0);
  const scenario = scenarios.find((s) => s.year === year);
  const selected = selectedId === null ? null : (sats.find((s) => s.id === selectedId) ?? null);
  const live = reading && reading.id === selectedId ? reading : null;
  const choose = (id: number) => {
    setSelectedId(id);
    setQuery("");
  };
  const clear = () => {
    setOrbit("");
    setPurpose("");
    setCountry("");
    setConstellation("");
  };

  return (
    <div className="tracker">
      <Globe
        sats={sats}
        visible={visible}
        scenarioYear={year}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onStatus={setStatus}
        onLive={setReading}
      />

      <header className="topbar">
        <Link href="/" className="brand">
          <BrandMark />
          Orbit Clock <small>by Zorqa</small>
        </Link>

        <div className="search" role="search">
          <label htmlFor="sat-search" className="sr-only">
            Find a satellite
          </label>
          <input
            id="sat-search"
            type="search"
            autoComplete="off"
            placeholder="Find a satellite by name, operator or NORAD number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) choose(results[0].id);
              if (e.key === "Escape") setQuery("");
            }}
          />
          {results.length ? (
            <ul className="results">
              {results.map((s) => (
                <li key={s.id}>
                  <button onClick={() => choose(s.id)}>
                    <span>{s.name}</span>
                    <span className="muted">
                      {s.operator || s.countryName}, {s.id}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : query.trim().length >= 2 && sats.length ? (
            <ul className="results">
              <li className="empty">No active satellite matches “{query.trim()}”. Try a NORAD number.</li>
            </ul>
          ) : null}
        </div>

        <button
          type="button"
          className="btn menu-btn"
          aria-expanded={navOpen}
          aria-controls="topnav"
          onClick={() => setNavOpen((o) => !o)}
        >
          Menu
        </button>
        <nav id="topnav" className="topnav" aria-label="Main" data-open={navOpen}>
          {NAV.filter((n) => n.href !== "/").map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      <div className="rail">
        <button className="btn" aria-expanded={filtersOpen} aria-controls="filters" onClick={() => setFiltersOpen((v) => !v)}>
          {filtered ? `Filters (${filterCount}), ${fmt(subset.length)} shown` : "Filters"}
        </button>
        {filtersOpen ? (
          <div id="filters" className="drawer">
            <label className="field">
              Orbit
              <select value={orbit} onChange={(e) => setOrbit(e.target.value)}>
                <option value="">All orbits</option>
                {Object.entries(ORBIT_NAMES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Purpose
              <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                <option value="">All purposes</option>
                {Object.entries(purposeLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Country
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">All countries</option>
                {options.countries.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.name} ({fmt(v.n)})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Constellation
              <select value={constellation} onChange={(e) => setConstellation(e.target.value)}>
                <option value="">All satellites</option>
                <option value="none">Not part of a large constellation</option>
                {options.constellations.map(([k, n]) => (
                  <option key={k} value={k}>
                    {k} ({fmt(n)})
                  </option>
                ))}
              </select>
            </label>
            {filtered ? (
              <button className="btn" onClick={clear}>
                Clear filters
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {selected ? (
        <aside className="detail" aria-label={`Details for ${selected.name}`}>
          <header>
            <div>
              <h2>{selected.name}</h2>
              <div className="muted small">
                NORAD {selected.id}, COSPAR {selected.cospar}
              </div>
            </div>
            <div className="detail-actions">
              <button className="close" onClick={copyLink}>
                {copied ? "Link copied" : "Copy link"}
              </button>
              <button className="close" onClick={() => setSelectedId(null)}>
                Close
              </button>
            </div>
          </header>
          <div className="detail-kind">
            <span className="sat-icon large" style={satIconStyle(iconFor(selected))} aria-hidden="true" />
            <span className="muted small">{ICON_LABELS[iconFor(selected)]}</span>
          </div>

          <div className="gauges" aria-live="off">
            <div>
              <span>Altitude</span>
              <b>{live ? `${fmt(Math.round(live.altKm))} km` : "…"}</b>
            </div>
            <div>
              <span>Speed</span>
              <b>{live && live.speedKms ? `${live.speedKms.toFixed(2)} km/s` : "…"}</b>
            </div>
            <div>
              <span>Latitude</span>
              <b>{live ? latLabel(live.lat) : "…"}</b>
            </div>
            <div>
              <span>Longitude</span>
              <b>{live ? lonLabel(live.lon) : "…"}</b>
            </div>
            <div>
              <span>One orbit</span>
              <b>{live ? `${Math.round(live.periodMin)} min` : "…"}</b>
            </div>
            <div>
              <span>Orbit</span>
              <b>{selected.orbit}</b>
            </div>
          </div>

          <div className={`service ${selected.mid >= year ? "beyond" : selected.high >= year ? "near" : "before"}`}>
            <div className="small muted">Expected to fly until</div>
            <div className="until">about {yearLabel(selected.mid)}</div>
            <div className="small muted">
              Range {rangeLabel(selected.low, selected.high)}.{" "}
              {selected.mid >= year
                ? `Likely still flying in ${year}.`
                : selected.high >= year
                  ? `Possibly still flying in ${year}.`
                  : `Likely retired before ${year}.`}
            </div>
          </div>

          <dl>
            <dt>Operator</dt>
            <dd>{selected.operator || "Unknown"}</dd>
            <dt>Country</dt>
            <dd>{selected.countryName || selected.country}</dd>
            <dt>Purpose</dt>
            <dd>{purposeLabels[selected.purpose] ?? selected.purpose}</dd>
            <dt>Orbit</dt>
            <dd>
              {ORBIT_NAMES[selected.orbit]}, {fmt(selected.perigeeKm)} to {fmt(selected.apogeeKm)} km, {selected.inclination}°
            </dd>
            <dt>Launched</dt>
            <dd>{selected.launch || "Unknown"}</dd>
            <dt>Life class</dt>
            <dd>
              {classLabels[selected.lifeClass]?.label ?? selected.lifeClass}, about {selected.lifeYears} years
            </dd>
            <dt>Based on</dt>
            <dd>{TIER_TEXT[selected.tier]}</dd>
          </dl>
          <p className="small muted" style={{ margin: "12px 0 0" }}>
            The brass line is one full orbit. <a href={asset("/method/")}>How the end year is estimated</a>
          </p>
        </aside>
      ) : null}

      <section className="deck" aria-label="Deadline counter">
        <div className="deck-text">
          <p
            className="deck-status"
            data-state={loadError ? "off" : status.startsWith("Tracking") ? "live" : status.startsWith("Loading") ? "wait" : "off"}
            aria-live="polite"
          >
            {loadError ? "The satellite catalogue did not load. Numbers are from the last build" : status}
            {filtered ? `, ${fmt(subset.length)} match your filters` : ""}
          </p>
          <h1 className="deck-headline" aria-live="polite">
            {fmt(count.mid)} of {filtered ? "these" : "today's"} {fmt(total)} active satellites are expected to still be
            flying in {year}.
          </h1>
          <p className="deck-why">
            {scenario ? (
              <>
                {scenario.why}{" "}
                {scenario.source ? (
                  <a href={scenario.source} rel="noopener noreferrer">
                    Source
                  </a>
                ) : null}
              </>
            ) : (
              <>
                Estimates run from {fmt(count.low)} to {fmt(count.high)}. <a href={asset("/method/")}>How we estimate</a>
              </>
            )}
          </p>
        </div>

        <div className="deck-controls">
          <div className="deadlines" role="group" aria-label="Deadline years">
            {scenarios.map((s) => (
              <button key={s.year} className="btn" aria-pressed={year === s.year} onClick={() => setYear(s.year)}>
                {s.label}
              </button>
            ))}
          </div>
          <YearBar series={series} year={year} deadlines={scenarios.map((s) => s.year)} onYear={setYear} />
          <div className="deck-foot">
            <ul className="legend" aria-label="Globe colours">
              <li>
                <span className="sat-icon key" style={{ ...satIconStyle("generic"), width: 26, height: 26, color: BAND_COLORS.beyond }} />
                Still flying in {year}
              </li>
              <li>
                <span className="sat-icon key" style={{ ...satIconStyle("generic"), width: 22, height: 22, color: BAND_COLORS.near }} />
                Retires in the 5 years before
              </li>
              <li>
                <span className="sat-icon key" style={{ ...satIconStyle("generic"), width: 18, height: 18, color: BAND_COLORS.before }} />
                Retires earlier
              </li>
            </ul>
            <div className="btn-row">
              <ShareButton count={count.mid} total={total} year={year} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
