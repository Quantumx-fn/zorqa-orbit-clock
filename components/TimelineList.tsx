"use client";

import { useEffect, useState } from "react";
import { dateLabel } from "@/lib/format";
import type { TimelineEntry } from "@/lib/types";

const CATS: { id: TimelineEntry["category"] | ""; label: string }[] = [
  { id: "", label: "Everything" },
  { id: "standards", label: "Standards" },
  { id: "policy", label: "Policy" },
  { id: "missions", label: "Missions" },
  { id: "research", label: "Research" },
  { id: "industry", label: "Industry" },
];

const KIND: Record<string, string> = {
  standards: "Standards",
  policy: "Policy",
  missions: "Missions",
  research: "Research",
  industry: "Industry",
};
const STATUS: Record<string, string> = { confirmed: "confirmed", planned: "planned", reported: "reported in the press" };

function whenLabel(d: string) {
  if (/^\d{4}$/.test(d)) return d;
  if (/^\d{4}-\d{2}$/.test(d)) {
    const [y, m] = d.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  }
  return dateLabel(d);
}

export function TimelineList({ entries, builtAt }: { entries: TimelineEntry[]; builtAt: string }) {
  const [cat, setCat] = useState<string>("");
  const [today, setToday] = useState(builtAt.slice(0, 10));
  useEffect(() => setToday(new Date().toISOString().slice(0, 10)), []);
  const shown = entries.filter((e) => !cat || e.category === cat);
  const firstPast = shown.findIndex((e) => e.date <= today);

  return (
    <>
      <div className="filters" role="group" aria-label="Filter by category">
        {CATS.map((c) => (
          <button key={c.id} className="btn" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <ol className="tl">
        {shown.map((e, i) => (
          <TimelineItem key={`${e.date}-${e.title}`} e={e} showNow={i === firstPast} />
        ))}
      </ol>
    </>
  );
}

function TimelineItem({ e, showNow }: { e: TimelineEntry; showNow: boolean }) {
  return (
    <>
      {showNow ? (
        <li className="now">Today</li>
      ) : null}
      <li className={e.status}>
        <div className="date">{whenLabel(e.date)}</div>
        <div>
          <div className="kind">
            {KIND[e.category]}, {STATUS[e.status]}
          </div>
          <h3>{e.title}</h3>
          <p className="body">
            {e.summary}{" "}
            {e.source ? (
              <a href={e.source} rel="noopener noreferrer">
                Source
              </a>
            ) : null}
          </p>
        </div>
      </li>
    </>
  );
}
