import type { Metadata } from "next";
import { readConfig, readPublicData } from "@/lib/server-data";
import { dateTimeLabel, rangeLabel } from "@/lib/format";
import type { LaunchItem, LaunchesFile, LifetimesConfig } from "@/lib/types";

export const metadata: Metadata = {
  title: "Launch Watch",
  description: "Upcoming and recent launches, each tagged with how long its satellites are likely to stay in orbit.",
};

function Launch({ l, labels }: { l: LaunchItem; labels: Record<string, string> }) {
  // Flag only launches whose low estimate already reaches 2035, so the flag means something.
  const past2035 = l.expectedUntil ? l.expectedUntil.low >= 2035 : false;
  const orbit = l.orbit && l.orbit !== "N/A" ? `${l.orbit} orbit` : "";
  const missionType = l.missionType && l.missionType !== "Unknown" ? l.missionType : "";
  return (
    <article className="launch">
      <div className="when">
        {dateTimeLabel(l.net)}
        <div>{l.status}</div>
      </div>
      <div>
        <h3>{l.mission || l.name}</h3>
        <div className="meta">
          {[l.rocket, l.provider, orbit, missionType].filter(Boolean).join(", ")}
        </div>
        {l.description ? (
          <p className="desc">
            {l.description.length > 280 ? l.description.slice(0, 277) + "…" : l.description}
          </p>
        ) : null}
      </div>
      <div className="life">
        {l.expectedUntil ? (
          <>
            <span className="cls">Likely in orbit until</span>
            <span className="yrs">{rangeLabel(l.expectedUntil.low, l.expectedUntil.high)}</span>
            <span className="cls">{l.lifeClass && l.lifeClass !== "unknown" ? labels[l.lifeClass] : "Mission type not published"}</span>
            {past2035 ? <span className="flag">Likely still flying in 2035</span> : null}
          </>
        ) : (
          <span className="cls">Crewed, cargo, test or deep space flight, so not counted.</span>
        )}
      </div>
    </article>
  );
}

export default function LaunchesPage() {
  const data = readPublicData<LaunchesFile | null>("launches.json", null);
  const lt = readConfig<LifetimesConfig>("lifetimes.json");
  const labels = Object.fromEntries(lt.classes.map((c) => [c.id, c.label]));
  const built = data ? Date.parse(data.generated) : Date.now();
  const upcoming = (data?.upcoming ?? []).filter((l) => Date.parse(l.net) >= built - 6 * 3600_000);
  const recentIds = new Set((data?.recent ?? []).map((l) => l.id));
  const recent = [
    ...(data?.upcoming ?? []).filter((l) => Date.parse(l.net) < built - 6 * 3600_000 && !recentIds.has(l.id)),
    ...(data?.recent ?? []),
  ].sort((a, b) => Date.parse(b.net) - Date.parse(a.net));

  return (
    <div className="page">
      <header className="page-head">
        <h1>Launch Watch</h1>
        <p className="lede">
        Every launch adds satellites that will fly for years. Each launch here carries a rough estimate of how long its
        payload is likely to stay in orbit, from its orbit and mission type. These are class averages, not mission
        specific figures.
        </p>
      </header>
      {!data ? (
        <p className="notice">Launch data has not been fetched yet.</p>
      ) : (
        <>
          <h2>Upcoming</h2>
          {upcoming.length ? upcoming.map((l) => <Launch key={l.id} l={l} labels={labels} />) : <p className="muted">The feed has no upcoming launches right now.</p>}
          <h2>Recent</h2>
          {recent.map((l) => (
            <Launch key={l.id} l={l} labels={labels} />
          ))}
          <p className="caption spaced">
            Launch data from <a href="https://thespacedevs.com">The Space Devs Launch Library 2</a>, updated{" "}
            {dateTimeLabel(data.generated)}. Times are UTC and often move.
          </p>
        </>
      )}
    </div>
  );
}
