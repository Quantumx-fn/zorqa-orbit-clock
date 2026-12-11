"use client";

import { fmt } from "@/lib/format";

const SITE = "https://orbit.zorqa.space";

/** Builds a 1200 by 630 card in the site's own look, and an X post link. Nothing leaves the browser. */
export function ShareButton({ count, total, year }: { count: number; total: number; year: number }) {
  const text = `${fmt(count)} of today's ${fmt(total)} active satellites are expected to still be flying in ${year}. See them all on the Orbit Clock by @zorqaSpace`;

  const download = () => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 630;
    const g = c.getContext("2d");
    if (!g) return;
    const css = getComputedStyle(document.documentElement);
    const face = (css.getPropertyValue("--font-display") || "").trim() || "Futura, system-ui, sans-serif";

    g.fillStyle = "#0a1530";
    g.fillRect(0, 0, 1200, 630);

    // The dial, cropped off the right edge
    const cx = 1010, cy = 315, r = 250;
    g.strokeStyle = "rgba(200,165,92,0.45)";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const l = i % 5 === 0 ? 18 : 8;
      g.strokeStyle = "#c8a55c";
      g.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * (r - l / 2), cy - Math.cos(a) * (r - l / 2));
      g.lineTo(cx + Math.sin(a) * (r + l / 2), cy - Math.cos(a) * (r + l / 2));
      g.stroke();
    }
    g.fillStyle = "#1b3a7a";
    g.beginPath();
    g.arc(cx, cy, 120, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "#e6ecf5";
    g.font = `400 76px ${face}`;
    const lines = [`${fmt(count)} of today's`, `${fmt(total)} active satellites`, `are expected to still`, `be flying in ${year}.`];
    lines.forEach((l, i) => g.fillText(l, 72, 170 + i * 88));
    g.fillStyle = "#93a3bf";
    g.font = `400 28px ${face}`;
    g.fillText("Orbit Clock by Zorqa. Estimates from open data. orbit.zorqa.space", 72, 570);

    const a = document.createElement("a");
    a.download = `orbit-clock-${year}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  };

  const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(SITE)}`;

  return (
    <>
      <a className="btn" href={intent} target="_blank" rel="noopener noreferrer">
        Share on X
      </a>
      <button className="btn" onClick={download}>
        Download image
      </button>
    </>
  );
}
