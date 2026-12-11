import type { Metadata } from "next";
import { Countdown } from "@/components/Countdown";
import { LaunchYearChart, SeriesChart } from "@/components/Charts";
import { readConfig, readPublicData } from "@/lib/server-data";
import { dateTimeLabel, fmt } from "@/lib/format";
import type { CounterFile, Scenario } from "@/lib/types";

export const metadata: Metadata = {
  title: "Quantum Clock",
  description: "How many of today's satellites will still be flying at each post quantum deadline, by orbit, purpose and country.",
};

const ORBIT_NAMES: Record<string, string> = {
  LEO: "Low Earth orbit",
  MEO: "Medium Earth orbit",
  GEO: "Geostationary",
  HEO: "Highly elliptical",
};

function GroupTable({
  title,
  rows,
  years,
  label,
}: {
  title: string;
  rows: [string, Record<string, number>][];
  years: number[];
  label: (k: string) => string;
}) {
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            <th scope="col">{title}</th>
            <th scope="col" className="num">
              Active today
            </th>
            {years.map((y) => (
              <th key={y} scope="col" className="num">
                Flying in {y}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td>{label(k)}</td>
              <td className="num">{fmt(v.total ?? 0)}</td>
              {years.map((y) => (
                <td key={y} className="num">
                  {fmt(v[String(y)] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ClockPage() {
  const counter = readPublicData<CounterFile | null>("counter.json", null);
  const scenarios = readConfig<Scenario[]>("scenarios.json");
  const purposeLabels = readConfig<{ purposeLabels: Record<string, string> }>("classify.json").purposeLabels;
  const years = scenarios.map((s) => s.year);

  if (!counter) {
    return (
      <div className="page narrow">
        <h1>Quantum Clock</h1>
        <p className="notice">The data has not been built yet. Run npm run data, then build again.</p>
      </div>
    );
  }

  const total = counter.activePayloads || 1;
  const share = (n?: number) => Math.min(((n ?? 0) / total) * 100, 100);
  const pct = (n?: number) => `${Math.round(share(n))}%`;

  const byOrbit = Object.entries(counter.byOrbit).sort((a, b) => (b[1].total ?? 0) - (a[1].total ?? 0));
  const byPurpose = Object.entries(counter.byPurpose).sort((a, b) => (b[1].total ?? 0) - (a[1].total ?? 0));
  const byCountry = Object.entries(counter.byCountry)
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 20)
    .map(([k, v]) => [k, { total: v.total, ...v.counts }] as [string, Record<string, number>]);
  const countryNames = Object.fromEntries(Object.entries(counter.byCountry).map(([k, v]) => [k, v.name]));

  return (
    <div className="page">
      <header className="page-head">
        <h1>Quantum Clock</h1>
        <p className="lede">
          Governments have set dates for retiring today&apos;s public key encryption. Satellites launched now will still be
          in orbit when those dates arrive. Here is how many of the {fmt(counter.activePayloads)} active satellites are
          expected to still be flying at each one.
        </p>
      </header>

      <div className="readings">
        {scenarios.map((s) => {
          const c = counter.scenarios[String(s.year)];
          return (
            <section key={s.year} className="reading" aria-label={`Until 1 January ${s.year}`}>
              <div className="when">Until 1 January {s.year}</div>
              <Countdown year={s.year} />
              <p className="count">
                <b>{fmt(c?.mid ?? 0)}</b> of today&apos;s satellites still flying, {pct(c?.mid)} of the fleet. Between{" "}
                {fmt(c?.low ?? 0)} and {fmt(c?.high ?? 0)}.
              </p>
              <svg className="share" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
                <rect className="share-track" x="0" y="0" width="100" height="6" />
                <rect className="share-range" x="0" y="0" width={share(c?.high)} height="6" />
                <rect className="share-mid" x="0" y="0" width={share(c?.mid)} height="6" />
                <rect className="share-low" x={share(c?.low)} y="0" width="0.4" height="6" />
              </svg>
              <p>
                {s.why}{" "}
                {s.source ? (
                  <a href={s.source} rel="noopener noreferrer">
                    Source
                  </a>
                ) : null}
              </p>
            </section>
          );
        })}
      </div>

      <h2>Today&apos;s satellites still flying, year by year</h2>
      <p className="prose muted">
        The steep early drop is mostly the large broadband constellations in low orbit, built to last about five years
        each. The satellites that last into the 2030s are mostly in geostationary and medium orbits, carrying
        communications, navigation and weather.
      </p>
      <div className="figure">
        <SeriesChart series={counter.series} />
      </div>

      <h2>By orbit</h2>
      <GroupTable title="Orbit" rows={byOrbit} years={years} label={(k) => ORBIT_NAMES[k] ?? k} />

      <h2>By purpose</h2>
      <GroupTable title="Purpose" rows={byPurpose} years={years} label={(k) => purposeLabels[k] ?? k} />

      <h2>By country, top 20</h2>
      <GroupTable title="Country" rows={byCountry} years={years} label={(k) => countryNames[k] ?? k} />

      <h2>By launch year</h2>
      <p className="prose muted">
        A satellite launched this year with a design life of ten years or more will still be in orbit for the 2035
        deadline. The orange part of each bar is the share already on track to be.
      </p>
      <div className="figure">
        <LaunchYearChart rows={counter.byLaunchYear} />
      </div>

      <p className="caption spaced">
        Built {dateTimeLabel(counter.generated)}. Counts use the central estimate unless a range is shown. The{" "}
        <a href="/method/">Method</a> page explains every assumption.
      </p>
    </div>
  );
}
