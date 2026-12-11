"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmt } from "@/lib/format";

/**
 * Playback style year scrubber. One bar per year, its height is how many of today's satellites are still flying
 * on 1 January of that year. Drag across, click a bar, or use the arrow keys.
 */
export function YearBar({
  series,
  year,
  deadlines,
  onYear,
}: {
  series: { year: number; mid: number }[];
  year: number;
  deadlines: number[];
  onYear: (y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [hover, setHover] = useState<number | null>(null);
  if (series.length < 2) return null;
  const y0 = series[0].year;
  const y1 = series[series.length - 1].year;
  const max = Math.max(...series.map((s) => s.mid), 1);
  const clamp = (y: number) => Math.min(y1, Math.max(y0, y));

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = ref.current!.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    return clamp(y0 + Math.floor(f * series.length));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 };
    if (e.key in step) onYear(clamp(year + step[e.key]));
    else if (e.key === "Home") onYear(y0);
    else if (e.key === "End") onYear(y1);
    else return;
    e.preventDefault();
  };

  const shown = hover ?? year;
  const shownCount = series.find((s) => s.year === shown)?.mid ?? 0;

  return (
    <div className="yearbar">
      <div className="yearbar-read" aria-hidden="true">
        {hover !== null && hover !== year ? (
          <>
            {hover}, {fmt(shownCount)} still flying
          </>
        ) : (
          <>Drag through the years</>
        )}
      </div>
      <div
        ref={ref}
        className="yearbar-track"
        role="slider"
        tabIndex={0}
        aria-label="Year"
        aria-valuemin={y0}
        aria-valuemax={y1}
        aria-valuenow={year}
        aria-valuetext={`${year}, ${fmt(series.find((s) => s.year === year)?.mid ?? 0)} still flying`}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          onYear(fromPointer(e));
        }}
        onPointerMove={(e) => {
          const y = fromPointer(e);
          setHover(y);
          if (dragging.current) onYear(y);
        }}
        onPointerUp={(e) => {
          dragging.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerLeave={() => setHover(null)}
      >
        {series.map((s, i) => {
          const on = s.year === year;
          const dl = deadlines.includes(s.year);
          return (
            <div key={s.year} className={`yb-col${on ? " on" : ""}${dl ? " dl" : ""}${s.year === hover ? " hov" : ""}`}>
              <div className="yb-bar" style={{ height: `${Math.max((s.mid / max) * 100, 1.5)}%`, animationDelay: `${i * 30}ms` }} />
              <div className="yb-label">{s.year % 5 === 0 || s.year === y0 || on ? s.year : ""}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
