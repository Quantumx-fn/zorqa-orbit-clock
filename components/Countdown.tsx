"use client";

import { useEffect, useState } from "react";

/** Days until 1 January of the given year, UTC. Ticks every half minute. */
export function Countdown({ year }: { year: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const ms = now === null ? null : Math.max(Date.UTC(year, 0, 1) - now, 0);
  if (ms === 0) return <div className="days passed">Deadline reached</div>;
  const days = ms === null ? "…" : Math.floor(ms / 86_400_000).toLocaleString("en-GB");
  return (
    <div className="days">
      {days} <small>days</small>
    </div>
  );
}
