import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const SITE = "https://orbit.zorqa.space";
const PAGES = ["/", "/clock/", "/timeline/", "/launches/", "/ground/", "/method/", "/press/"];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PAGES.map((p) => ({
    url: SITE + p,
    lastModified: now,
    changeFrequency: p === "/" || p === "/ground/" ? "hourly" : "daily",
    priority: p === "/" ? 1 : 0.6,
  }));
}
