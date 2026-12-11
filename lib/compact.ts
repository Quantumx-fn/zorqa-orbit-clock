import type { CompactTable } from "./types";

export function toCompact<T extends Record<string, unknown>>(items: T[], fields: (keyof T & string)[]): CompactTable {
  return {
    fields,
    rows: items.map((it) => fields.map((f) => (it[f] ?? null) as string | number | null)),
  };
}

export function fromCompact<T>(table: CompactTable): T[] {
  const { fields, rows } = table;
  return rows.map((r) => {
    const o: Record<string, unknown> = {};
    for (let i = 0; i < fields.length; i++) o[fields[i]] = r[i];
    return o as T;
  });
}
