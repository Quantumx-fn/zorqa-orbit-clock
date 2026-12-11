"use client";

import { useState } from "react";
import { fmt } from "@/lib/format";

const W = 760;
const H = 300;
const M = { t: 16, r: 16, b: 32, l: 56 };
const IW = W - M.l - M.r;
const IH = H - M.t - M.b;

/** Same validated hues as the globe. */
const C = { main: "#e76624", band: "rgba(231,102,36,0.2)", other: "#338ced", ring: "#0f1d3e" };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function ticks(max: number, n = 4) {
  return Array.from({ length: n + 1 }, (_, i) => (max / n) * i);
}

function Tip({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  const w = 190;
  const h = 18 * lines.length + 12;
  const tx = Math.min(Math.max(x + 12, M.l), W - w - 4);
  const ty = Math.max(y - h - 8, 2);
  return (
    <g pointerEvents="none">
      <rect x={tx} y={ty} width={w} height={h} rx={6} fill="#0a1530" stroke="#c8a55c" strokeOpacity={0.6} />
      {lines.map((l, i) => (
        <text key={i} x={tx + 10} y={ty + 20 + i * 18} style={{ fill: i === 0 ? "#e6ecf5" : "#93a3bf", fontSize: 13 }}>
          {l}
        </text>
      ))}
    </g>
  );
}

export function SeriesChart({ series }: { series: { year: number; mid: number; low: number; high: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (series.length < 2) return null;
  const x0 = series[0].year;
  const x1 = series[series.length - 1].year;
  const max = niceMax(Math.max(...series.map((s) => s.high)));
  const x = (yr: number) => M.l + ((yr - x0) / (x1 - x0)) * IW;
  const y = (v: number) => M.t + IH - (v / max) * IH;
  const line = series.map((s, i) => `${i ? "L" : "M"}${x(s.year)},${y(s.mid)}`).join("");
  const area =
    series.map((s, i) => `${i ? "L" : "M"}${x(s.year)},${y(s.high)}`).join("") +
    [...series].reverse().map((s) => `L${x(s.year)},${y(s.low)}`).join("") +
    "Z";
  const h = hover === null ? null : series[hover];
  return (
    <figure style={{ margin: 0 }}>
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Today's active satellites expected to still be flying, by year, with low and high estimates"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - M.l) / IW) * (x1 - x0));
          setHover(i >= 0 && i < series.length ? i : null);
        }}
      >
        {ticks(max).map((t) => (
          <g key={t}>
            <line className="grid" x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end">
              {fmt(t)}
            </text>
          </g>
        ))}
        {series
          .filter((s) => s.year % 5 === 0 || s.year === x0)
          .map((s) => (
            <text key={s.year} x={x(s.year)} y={H - 10} textAnchor="middle">
              {s.year}
            </text>
          ))}
        <path d={area} fill={C.band} />
        <path d={line} fill="none" stroke={C.main} strokeWidth={2} />
        {h ? (
          <>
            <line x1={x(h.year)} x2={x(h.year)} y1={M.t} y2={M.t + IH} stroke="#c8a55c" strokeOpacity={0.5} />
            <circle cx={x(h.year)} cy={y(h.mid)} r={5} fill={C.main} stroke={C.ring} strokeWidth={2} />
            <Tip
              x={x(h.year)}
              y={y(h.mid)}
              lines={[`1 January ${h.year}`, `Estimate ${fmt(h.mid)}`, `Range ${fmt(h.low)} to ${fmt(h.high)}`]}
            />
          </>
        ) : null}
      </svg>
      <figcaption className="caption">The line is the central estimate. The shaded band runs from the low to the high estimate.</figcaption>
    </figure>
  );
}

export function LaunchYearChart({ rows }: { rows: { year: number; launched: number; beyond2035: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = rows.filter((r) => r.year >= 2000);
  if (!data.length) return null;
  const max = niceMax(Math.max(...data.map((r) => r.launched)));
  const step = IW / data.length;
  const bw = Math.max(step - 2, 2);
  const y = (v: number) => M.t + IH - (v / max) * IH;
  const h = hover === null ? null : data[hover];
  return (
    <figure style={{ margin: 0 }}>
      <ul className="legend" style={{ display: "flex", gap: 20, marginBottom: 8 }}>
        <li>
          <span className="swatch" style={{ width: 10, height: 10, background: C.other }} />
          Active today
        </li>
        <li>
          <span className="swatch" style={{ width: 10, height: 10, background: C.main }} />
          Of those, likely still flying in 2035
        </li>
      </ul>
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Active satellites by launch year, and how many of them are likely still flying in 2035"
        onMouseLeave={() => setHover(null)}
      >
        {ticks(max).map((t) => (
          <g key={t}>
            <line className="grid" x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end">
              {fmt(t)}
            </text>
          </g>
        ))}
        {data.map((r, i) => {
          const bx = M.l + i * step + 1;
          const rest = r.launched - r.beyond2035;
          return (
            <g key={r.year} onMouseEnter={() => setHover(i)}>
              <rect x={M.l + i * step} y={M.t} width={step} height={IH} fill="transparent" />
              {rest > 0 ? (
                <rect x={bx} y={y(r.launched)} width={bw} height={Math.max(y(r.beyond2035) - y(r.launched) - (r.beyond2035 ? 2 : 0), 0)} rx={2} fill={C.other} opacity={hover === null || hover === i ? 1 : 0.45} />
              ) : null}
              {r.beyond2035 > 0 ? (
                <rect x={bx} y={y(r.beyond2035)} width={bw} height={M.t + IH - y(r.beyond2035)} rx={2} fill={C.main} opacity={hover === null || hover === i ? 1 : 0.45} />
              ) : null}
              {r.year % 5 === 0 ? (
                <text x={bx + bw / 2} y={H - 10} textAnchor="middle">
                  {r.year}
                </text>
              ) : null}
            </g>
          );
        })}
        {h ? (
          <Tip
            x={M.l + hover! * step}
            y={y(h.launched)}
            lines={[`Launched in ${h.year}`, `Active today ${fmt(h.launched)}`, `Likely flying in 2035 ${fmt(h.beyond2035)}`]}
          />
        ) : null}
      </svg>
    </figure>
  );
}
