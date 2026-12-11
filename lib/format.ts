export const fmt = (n: number) => n.toLocaleString("en-GB");

export function yearLabel(decimal: number): string {
  if (!Number.isFinite(decimal)) return "unknown";
  return String(Math.floor(decimal));
}

export function rangeLabel(low: number, high: number): string {
  const a = Math.floor(low);
  const b = Math.floor(high);
  return a === b ? String(a) : `${a} to ${b}`;
}

export function dateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function dateTimeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC"
  );
}

/** Base path for static hosting under a sub path, for example GitHub Pages without a custom domain. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (p: string) => `${BASE_PATH}${p}`;
