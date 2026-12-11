import type { Metadata } from "next";
import { readPublicData } from "@/lib/server-data";
import { asset, dateTimeLabel, fmt } from "@/lib/format";
import type { GroundFile } from "@/lib/types";

export const metadata: Metadata = {
  title: "Ground Live",
  description: "Volunteer ground stations around the world listening to satellites, from the open SatNOGS network.",
};

export default function GroundPage() {
  const data = readPublicData<GroundFile>("ground.json", { generated: null, available: false, stations: [], observations: [] });
  const stations = data.stations.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  return (
    <div className="page">
      <header className="page-head">
        <h1>Ground Live</h1>
        <p className="lede">
        Satellites talk to the ground constantly. The open SatNOGS network is a set of volunteer ground stations that
        record those signals and publish them. Every dot below is a station that is online right now, and every row is a
        recent pass that a station heard well.
        </p>
      </header>
      {!data.available ? (
        <p className="notice">
          The SatNOGS feed did not answer on the last update. This page fills in again on the next hourly refresh.
        </p>
      ) : null}

      <div className="map" style={{ backgroundImage: `url(${asset("/textures/earth.jpg")})`, marginTop: 8 }} role="img" aria-label={`Map of ${stations.length} online ground stations`}>
        {stations.map((s) => (
          <span
            key={s.id}
            className="station"
            title={s.name}
            style={{ left: `${((s.lng + 180) / 360) * 100}%`, top: `${((90 - s.lat) / 180) * 100}%` }}
          />
        ))}
      </div>
      <p className="caption">
        {fmt(stations.length)} stations online{data.generated ? <>, updated {dateTimeLabel(data.generated)}</> : null}.
      </p>

      <h2>Recent good observations</h2>
      {data.observations.length === 0 ? <p className="muted">No observations in the current snapshot.</p> : null}
      {data.observations.slice(0, 30).map((o) => (
        <div key={o.id} className="obs">
          {o.waterfall ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.waterfall} alt={`Waterfall plot of the signal from ${o.satellite}`} loading="lazy" />
          ) : (
            <div />
          )}
          <div>
            <strong>{o.satellite || (o.noradId ? `NORAD ${o.noradId}` : "Unknown satellite")}</strong>
            <div className="muted small">
              Heard by {o.station || "a station"} on {dateTimeLabel(o.start)}
              {o.frequencyHz ? <>, {(o.frequencyHz / 1e6).toFixed(3)} MHz</> : null}
              {o.mode ? <>, {o.mode}</> : null}
            </div>
            <a href={o.url} rel="noopener noreferrer" className="small">
              Open on SatNOGS
            </a>
          </div>
        </div>
      ))}
      <p className="caption spaced">
        Data from the <a href="https://network.satnogs.org">SatNOGS Network</a>, published under CC BY-SA 4.0.
      </p>
    </div>
  );
}
