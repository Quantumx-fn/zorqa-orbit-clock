import { ImageResponse } from "next/og";
import { readPublicData } from "@/lib/server-data";
import type { CounterFile } from "@/lib/types";

const size = { width: 1200, height: 630 };
export const dynamic = "force-static";

const fmt = (n: number) => n.toLocaleString("en-US");

/** The preview card shown when the site is shared, made at build time from the current counts. Served as /og.png. */
export function GET() {
  const c = readPublicData<CounterFile | null>("counter.json", null);
  const total = c?.activePayloads ?? 0;
  const y2030 = c?.scenarios["2030"]?.mid ?? 0;
  const y2035 = c?.scenarios["2035"]?.mid ?? 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", position: "relative",
          background: "radial-gradient(circle at 78% 50%, #13254f 0%, #0a1530 60%)",
          color: "#e6ecf5", padding: "64px 72px", fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute", right: -90, top: 65, width: 500, height: 500, borderRadius: 250,
            border: "3px solid #c8a55c", display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute", right: 70, top: 225, width: 180, height: 180, borderRadius: 90,
            background: "#e6ecf5", opacity: 0.92, display: "flex",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 680 }}>
          <div style={{ display: "flex", fontSize: 30, color: "#c8a55c" }}>Orbit Clock by Zorqa</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 58, lineHeight: 1.12, letterSpacing: -1 }}>
              {`${fmt(y2030)} of today's ${fmt(total)} active satellites are expected to still be flying in 2030.`}
            </div>
            <div style={{ display: "flex", fontSize: 30, color: "#93a3bf", marginTop: 28 }}>
              {`About ${fmt(y2035)} in 2035. See every one of them live.`}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#93a3bf" }}>orbit.zorqa.space</div>
        </div>
      </div>
    ),
    size,
  );
}
