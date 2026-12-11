import type { Metadata } from "next";
import { readConfig, readPublicData } from "@/lib/server-data";
import { fmt } from "@/lib/format";
import type { CounterFile, LifetimesConfig, PlannedEnd, Scenario } from "@/lib/types";

export const metadata: Metadata = {
  title: "Method",
  description: "How the Orbit Clock estimates when each satellite will stop flying, and where every number comes from.",
};

const SOURCES = [
  {
    name: "CelesTrak SATCAT and GP data",
    url: "https://celestrak.org",
    use: "The list of objects in orbit, their status, owner and orbit, and the orbital elements that place each satellite on the globe.",
    licence: "Free public data, credited to CelesTrak",
    refresh: "Orbits every 2 hours, catalogue daily",
  },
  {
    name: "GCAT by Jonathan McDowell",
    url: "https://planet4589.org/space/gcat/",
    use: "Mass, manoeuvre capability, operator and mission category for each payload.",
    licence: "CC BY 4.0",
    refresh: "Weekly",
  },
  {
    name: "UCS Satellite Database",
    url: "https://www.ucsusa.org/resources/satellite-database",
    use: "Published expected lifetimes, where available.",
    licence: "Free with credit to the Union of Concerned Scientists",
    refresh: "Imported by hand when a new edition is out",
  },
  {
    name: "The Space Devs Launch Library 2",
    url: "https://thespacedevs.com",
    use: "Upcoming and recent launches.",
    licence: "Free tier with credit",
    refresh: "Hourly",
  },
  {
    name: "SatNOGS Network",
    url: "https://network.satnogs.org",
    use: "Online ground stations and recent observations.",
    licence: "CC BY-SA 4.0",
    refresh: "Hourly",
  },
  {
    name: "NASA Blue Marble",
    url: "https://visibleearth.nasa.gov/collection/1484/blue-marble",
    use: "The Earth image on the globe and map.",
    licence: "Public domain, credited to NASA",
    refresh: "Static",
  },
];

export default function MethodPage() {
  const lt = readConfig<LifetimesConfig>("lifetimes.json");
  const scenarios = readConfig<Scenario[]>("scenarios.json");
  const planned = readConfig<Record<string, PlannedEnd>>("planned-ends.json");
  const counter = readPublicData<CounterFile | null>("counter.json", null);

  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Method</h1>
        <p className="lede">
        The Orbit Clock asks one question. Of the satellites working in orbit today, how many will still be flying when
        today&apos;s public key encryption is due to be retired? Nobody publishes an end date for every satellite, so the
        answer is an estimate. This page sets out exactly how it is made, so anyone can check it or disagree with it.
        </p>
      </header>
      <div className="prose">

      <h2>1. Which satellites are counted</h2>
      <p>
        We start from the CelesTrak satellite catalogue and keep payloads that orbit the Earth, have not decayed, and are
        marked as operational, partly operational, backup, spare or on an extended mission. Rocket bodies, debris and
        dead satellites are left out.
        {counter ? <> On the last build that gave {fmt(counter.activePayloads)} satellites.</> : null}
      </p>

      <h2>2. How long each one is expected to fly</h2>
      <p>Each satellite gets a design life from the first source that applies.</p>
      <ol>
        <li>
          <strong>Published life.</strong> Where the UCS Satellite Database lists an expected lifetime, we use it.
        </li>
        <li>
          <strong>Class default.</strong> Otherwise we place the satellite in a class from its orbit, mass, purpose and
          constellation, and use a typical life for that class. The classes are below.
        </li>
        <li>
          <strong>Orbital decay cap.</strong> A satellite in a very low orbit with no way to raise it will fall back to
          Earth sooner than its design life. For satellites with no known propulsion we cap the life by perigee height.
        </li>
      </ol>
      <p>
        The expected end year is launch year plus life. We also give a low and a high estimate, at{" "}
        {lt.range.low * 100} and {lt.range.high * 100} percent of the life. Many satellites outlive their design life,
        so anything already past it is treated as working for about {lt.pastDesignLife.midYears} more years, possibly{" "}
        {lt.pastDesignLife.highYears} or more.
      </p>

      <div className="table-wrap sans">
        <table>
          <thead>
            <tr>
              <th scope="col">Class</th>
              <th scope="col" className="num">
                Typical life, years
              </th>
            </tr>
          </thead>
          <tbody>
            {lt.classes.map((c) => (
              <tr key={c.id}>
                <td>{c.label}</td>
                <td className="num">{c.years}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap sans spaced">
        <table>
          <thead>
            <tr>
              <th scope="col">Perigee below</th>
              <th scope="col" className="num">
                Life capped at, years
              </th>
            </tr>
          </thead>
          <tbody>
            {lt.decayCaps.map((c) => (
              <tr key={c.perigeeBelowKm}>
                <td>{fmt(c.perigeeBelowKm)} km, no propulsion</td>
                <td className="num">{c.years}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Announced end dates</h3>
      <p>
        When an operator has announced when a mission will end, that date replaces the estimate. These satellites are
        marked &ldquo;Announced end of mission&rdquo; on the globe.
      </p>
      <div className="table-wrap sans">
        <table>
          <thead>
            <tr>
              <th scope="col">Satellite</th>
              <th scope="col">Expected end</th>
              <th scope="col">Basis</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(planned).map(([id, e]) => (
              <tr key={id}>
                <td>
                  {e.name}, NORAD {id}
                </td>
                <td>
                  {Math.floor(e.low)} to {Math.floor(e.high)}
                </td>
                <td>
                  {e.basis}{" "}
                  <a href={e.source} rel="noopener">
                    Source
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>3. The deadline years</h2>
      {scenarios.map((s) => (
        <p key={s.year}>
          <strong>{s.year}.</strong> {s.why}{" "}
          {s.source ? (
            <a href={s.source} rel="noopener noreferrer">
              Source
            </a>
          ) : null}
        </p>
      ))}
      <p>
        A satellite counts as still flying in a given year if its expected end falls on or after 1 January of that year.
      </p>

      <h2>4. What this does not say</h2>
      <p>
        The Orbit Clock does not know what encryption any satellite uses, and it does not claim that any satellite is
        vulnerable. Many operators are already planning upgrades. The point is simpler. Satellites stay in orbit for
        years, often longer than planned, and the security choices made before launch have to last that long.
      </p>
      <p>
        Class defaults are averages. Individual satellites will differ, sometimes by a lot. If you operate a satellite
        and want its figures corrected, email <a href="mailto:hi@zorqa.space">hi@zorqa.space</a> and we will update it.
      </p>

      <h2>5. Sources</h2>
      <div className="table-wrap sans compact">
        <table>
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Used for</th>
              <th scope="col">Licence</th>
              <th scope="col">Refresh</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.map((s) => (
              <tr key={s.name}>
                <td>
                  <a href={s.url} rel="noopener noreferrer">
                    {s.name}
                  </a>
                </td>
                <td>{s.use}</td>
                <td>{s.licence}</td>
                <td>{s.refresh}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="spaced-sm">
        The code, the class table and the timeline are all open source. Changes to any of them go through a public pull
        request.
      </p>
      </div>
    </div>
  );
}
