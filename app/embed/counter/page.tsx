import type { Metadata } from "next";
import { readConfig, readPublicData } from "@/lib/server-data";
import { fmt } from "@/lib/format";
import type { CounterFile, Scenario } from "@/lib/types";

export const metadata: Metadata = { title: "Live counter", robots: { index: false } };

export default function EmbedCounter() {
  const counter = readPublicData<CounterFile | null>("counter.json", null);
  const s = readConfig<Scenario[]>("scenarios.json")[0];
  const c = counter?.scenarios[String(s.year)];
  return (
    <div className="embed">
      <p className="headline" style={{ margin: "0 0 12px" }}>
        {fmt(c?.mid ?? 0)} of today&apos;s {fmt(counter?.activePayloads ?? 0)} active satellites are expected to still be
        flying in {s.year}.
      </p>
      <a href="https://orbit.zorqa.space" target="_blank" rel="noopener noreferrer" className="small">
        Orbit Clock by Zorqa, live at orbit.zorqa.space
      </a>
    </div>
  );
}
