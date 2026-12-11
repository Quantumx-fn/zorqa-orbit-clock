import type { Metadata } from "next";
import { TimelineList } from "@/components/TimelineList";
import { readPublicData } from "@/lib/server-data";
import type { TimelineEntry } from "@/lib/types";

export const metadata: Metadata = {
  title: "Timeline",
  description: "Post quantum standards, government deadlines, quantum computing progress and space missions on one timeline.",
};

export default function TimelinePage() {
  const data = readPublicData<{ generated: string; entries: TimelineEntry[] } | TimelineEntry[] | null>(
    "timeline.json",
    null,
  );
  const entries = Array.isArray(data) ? data : (data?.entries ?? []);
  const generated = Array.isArray(data) || !data ? new Date().toISOString() : data.generated;
  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Timeline</h1>
        <p className="lede">
        Standards, government deadlines, quantum computing progress and missions in space, newest first. Confirmed
        entries link to a primary source. Planned entries are dates that have been announced. Reported entries come from
        press coverage and may change.
        </p>
      </header>
      <TimelineList entries={entries} builtAt={generated} />
    </div>
  );
}
