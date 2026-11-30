/**
 * Agreed cell formats for imported Sheets. Each parser returns a clean value,
 * null for an empty cell, or throws ParseError with a message for the sheet owner.
 */
export class ParseError extends Error {}

export function isEmpty(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  const s = String(v).trim();
  return s === "" || /^(n\/a|na|-|—|null|none|tbc|tba)$/i.test(s);
}

export function text(v: unknown): string | null {
  return isEmpty(v) ? null : String(v).trim().replace(/\s+/g, " ");
}

export function int(v: unknown): number | null {
  if (isEmpty(v)) return null;
  const s = String(v).trim().replace(/,/g, "");
  if (!/^-?\d+$/.test(s)) throw new ParseError(`"${v}" is not a whole number`);
  return Number(s);
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/** Accepts 2026-12-08, 08/12/2026 (day first), 8 Dec 2026, 8-Dec-26. Returns YYYY-MM-DD. */
export function date(v: unknown): string | null {
  if (isEmpty(v)) return null;
  const s = String(v).trim();
  let y: number, m: number, d: number;
  let mt: RegExpMatchArray | null;
  if ((mt = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [+mt[1], +mt[2], +mt[3]];
  else if ((mt = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})$/))) [d, m, y] = [+mt[1], +mt[2], +mt[3]];
  else if ((mt = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{2}|\d{4})$/))) {
    const name = mt[2].toLowerCase();
    const month = MONTHS[name.slice(0, 4)] ?? MONTHS[name.slice(0, 3)];
    if (!month) throw new ParseError(`"${s}" has an unknown month`);
    [d, m, y] = [+mt[1], month, +mt[3]];
  }
  else throw new ParseError(`"${s}" is not a date. Use YYYY-MM-DD or DD/MM/YYYY`);
  if (y < 100) y += 2000;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d)
    throw new ParseError(`"${s}" is not a real date`);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Accepts 08:30, 8.30, 8:30 AM, 1:30pm, 1330. Returns HH:MM (24h). */
export function time(v: unknown): string | null {
  if (isEmpty(v)) return null;
  const s = String(v).trim().toLowerCase().replace(/\s+/g, "");
  const mt = s.match(/^(\d{1,2})(?:[:.](\d{2})|(\d{2}))?(am|pm)?$/);
  if (!mt) throw new ParseError(`"${v}" is not a time. Use HH:MM, for example 08:30 or 13:30`);
  let h = +mt[1];
  const min = +(mt[2] ?? mt[3] ?? 0);
  const ampm = mt[4];
  if (ampm) {
    if (h < 1 || h > 12) throw new ParseError(`"${v}" is not a valid 12-hour time`);
    if (ampm === "pm" && h !== 12) h += 12;
    if (ampm === "am" && h === 12) h = 0;
  }
  if (h > 23 || min > 59) throw new ParseError(`"${v}" is not a valid time`);
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export function weekday(v: unknown): Day | null {
  if (isEmpty(v)) return null;
  const k = String(v).trim().slice(0, 3).toLowerCase();
  const d = DAYS.find((x) => x === k);
  if (!d) throw new ParseError(`"${v}" is not a day of the week`);
  return d;
}

/** Map a cell to one of the allowed values, using aliases. */
export function oneOf<T extends string>(allowed: Record<string, T>, label: string) {
  return (v: unknown): T | null => {
    if (isEmpty(v)) return null;
    const k = String(v).trim().toLowerCase().replace(/[\s_-]+/g, " ");
    const hit = allowed[k];
    if (!hit) throw new ParseError(`"${v}" is not a valid ${label}. Use one of: ${[...new Set(Object.values(allowed))].join(", ")}`);
    return hit;
  };
}

export function email(v: unknown): string | null {
  if (isEmpty(v)) return null;
  const s = String(v).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new ParseError(`"${v}" is not an email address`);
  return s;
}

export function url(v: unknown): string | null {
  if (isEmpty(v)) return null;
  const s = String(v).trim();
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return s;
  } catch {
    throw new ParseError(`"${s}" is not a web link (it must start with https://)`);
  }
}

/** "a, b; c" → ["a","b","c"] */
export function list(v: unknown): string[] {
  if (isEmpty(v)) return [];
  return String(v)
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** "Coursework 50; Exam 50" or "CW 60%, Exam 40%" → [{component, weight}], weights must total 100. */
export function weighting(v: unknown): { component: string; weight: number }[] | null {
  if (isEmpty(v)) return null;
  const parts = list(v).map((p) => {
    const mt = p.match(/^(.*?)[\s:]*(\d{1,3})\s*%?$/);
    if (!mt || !mt[1].trim()) throw new ParseError(`"${p}" should look like "Coursework 50"`);
    return { component: mt[1].trim(), weight: +mt[2] };
  });
  const total = parts.reduce((a, b) => a + b.weight, 0);
  if (total !== 100) throw new ParseError(`Assessment weights add up to ${total}, not 100`);
  return parts;
}

/** Header normaliser: "Start Time " → "start_time". */
export function headerKey(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
