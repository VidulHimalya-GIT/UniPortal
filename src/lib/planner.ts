/**
 * Smart day planner. Pure functions: given one day's classes, the student's own plans and
 * upcoming deadlines, build the day, find clashes and free slots, and suggest study blocks.
 * No database access here so it is easy to test (see __tests__/planner.test.ts).
 */
import { addDays } from "./time";

export type PlanSession = {
  id: string;
  startTime: string; // "HH:MM" or "HH:MM:SS"
  endTime: string;
  moduleCode: string;
  moduleName: string;
  room: string | null;
  sessionType: string | null;
  status: "scheduled" | "cancelled" | "online";
  statusNote?: string | null;
  lecturerName?: string | null;
};
export type PlanPersonal = { id: string; title: string; startTime: string; endTime: string };
export type PlanDeadline = { id: string; title: string; dueOn: string; moduleCode: string | null };
export type PlanEvent = { id: string; title: string; kind: string };

export type Block = {
  kind: "class" | "personal" | "study" | "free";
  start: string; // "HH:MM"
  end: string;
  title: string;
  detail?: string;
  clash?: boolean;
  cancelled?: boolean;
  ref?: string;
};
export type Clash = { a: string; b: string; start: string; end: string; involvesPersonal: boolean };
export type Nudge = { tone: "warn" | "info" | "good"; text: string };
export type DayPlan = {
  date: string;
  blocks: Block[];
  clashes: Clash[];
  nudges: Nudge[];
  classMinutes: number;
  freeMinutes: number;
  dueSoon: (PlanDeadline & { daysLeft: number })[];
};

export const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const toHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** "14:30" → "2:30 PM" */
export function clock(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}

type Busy = { start: number; end: number; label: string; personal: boolean; ref: string };

export function buildDayPlan(input: {
  date: string;
  sessions: PlanSession[];
  personal?: PlanPersonal[];
  deadlines?: PlanDeadline[];
  events?: PlanEvent[];
  /** Campus time "HH:MM" when the plan is for today; free time before it is not offered. */
  now?: string;
  dayStart?: string;
  dayEnd?: string;
}): DayPlan {
  const { date } = input;
  const personal = input.personal ?? [];
  const events = input.events ?? [];
  const dayStart = toMin(input.dayStart ?? "08:00");
  const dayEnd = toMin(input.dayEnd ?? "18:00");
  const nudges: Nudge[] = [];

  // ---- fixed commitments ----
  const busy: Busy[] = [];
  const blocks: Block[] = [];
  for (const s of input.sessions) {
    const start = toMin(s.startTime);
    const end = toMin(s.endTime);
    const label = `${s.moduleCode} ${s.sessionType ?? "class"}`.trim();
    const cancelled = s.status === "cancelled";
    blocks.push({
      kind: "class",
      start: toHHMM(start),
      end: toHHMM(end),
      title: s.moduleName,
      detail: [s.moduleCode, s.sessionType, s.status === "online" ? "Online" : s.room ?? "Room TBC", s.lecturerName].filter(Boolean).join(" · "),
      cancelled,
      ref: s.id,
    });
    if (cancelled) {
      nudges.push({ tone: "info", text: `${label} at ${clock(toHHMM(start))} is cancelled${s.statusNote ? ` (${s.statusNote})` : ""}. That time is free now.` });
      continue;
    }
    busy.push({ start, end, label: `${label} (${clock(toHHMM(start))})`, personal: false, ref: s.id });
  }
  for (const p of personal) {
    const start = toMin(p.startTime);
    const end = toMin(p.endTime);
    blocks.push({ kind: "personal", start: toHHMM(start), end: toHHMM(end), title: p.title, detail: "Your plan", ref: p.id });
    busy.push({ start, end, label: `${p.title} (${clock(toHHMM(start))})`, personal: true, ref: p.id });
  }
  busy.sort((a, b) => a.start - b.start || a.end - b.end);

  // ---- clashes ----
  const clashes: Clash[] = [];
  const clashRefs = new Set<string>();
  for (let i = 0; i < busy.length; i++) {
    for (let j = i + 1; j < busy.length && busy[j].start < busy[i].end; j++) {
      const a = busy[i];
      const b = busy[j];
      const start = Math.max(a.start, b.start);
      const end = Math.min(a.end, b.end);
      if (end <= start) continue;
      clashes.push({ a: a.label, b: b.label, start: toHHMM(start), end: toHHMM(end), involvesPersonal: a.personal || b.personal });
      clashRefs.add(a.ref);
      clashRefs.add(b.ref);
    }
  }
  for (const b of blocks) if (b.ref && clashRefs.has(b.ref)) b.clash = true;
  for (const c of clashes) {
    const fix = c.involvesPersonal ? " Move your plan, or check with your lecturer." : " Check with your batch rep which one you should attend.";
    nudges.unshift({ tone: "warn", text: `Clash from ${clock(c.start)} to ${clock(c.end)}: ${c.a} overlaps ${c.b}.${fix}` });
  }

  // ---- back-to-back room changes ----
  const classes = busy.filter((b) => !b.personal);
  for (let i = 0; i + 1 < classes.length; i++) {
    const a = input.sessions.find((s) => s.id === classes[i].ref)!;
    const b = input.sessions.find((s) => s.id === classes[i + 1].ref)!;
    if (classes[i].end === classes[i + 1].start && a.room && b.room && a.room !== b.room && a.status !== "online" && b.status !== "online") {
      nudges.push({ tone: "info", text: `Back to back at ${clock(toHHMM(classes[i].end))}: ${a.moduleCode} in ${a.room}, then ${b.moduleCode} in ${b.room}. Leave on time.` });
    }
  }

  // ---- calendar events on the day ----
  for (const e of events) {
    if (e.kind === "holiday") nudges.unshift({ tone: "info", text: `${e.title}: it's a holiday.` });
    else if (e.kind === "exam") nudges.unshift({ tone: "warn", text: `Exams: ${e.title}. Check your paper times.` });
    else if (e.kind === "event") nudges.push({ tone: "info", text: `On today: ${e.title}.` });
  }

  // ---- free slots ----
  const from = input.now ? Math.max(dayStart, Math.ceil(toMin(input.now) / 15) * 15) : dayStart;
  const gaps: { start: number; end: number }[] = [];
  let cursor = from;
  for (const b of busy) {
    if (b.start > cursor) gaps.push({ start: cursor, end: Math.min(b.start, dayEnd) });
    cursor = Math.max(cursor, b.end);
    if (cursor >= dayEnd) break;
  }
  if (cursor < dayEnd) gaps.push({ start: cursor, end: dayEnd });
  const usable = gaps.filter((g) => g.end - g.start >= 30);

  // ---- deadlines and study blocks ----
  const dueSoon = (input.deadlines ?? [])
    .map((d) => ({ ...d, daysLeft: daysBetween(date, d.dueOn) }))
    .filter((d) => d.daysLeft >= 0 && d.daysLeft <= 14)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title));

  const classMinutes = classes.reduce((n, c) => n + (c.end - c.start), 0);
  const study: Block[] = [];
  const free: Block[] = [];
  let next = 0;
  for (const g of usable) {
    let start = g.start;
    // Give the most urgent deadlines the first slots, at most 90 minutes each, leaving a 15 minute break.
    while (g.end - start >= 45 && next < dueSoon.length && study.length < 3) {
      const d = dueSoon[next++];
      const len = Math.min(90, g.end - start);
      study.push({ kind: "study", start: toHHMM(start), end: toHHMM(start + len), title: `Work on: ${d.title}`, detail: d.daysLeft === 0 ? "Due today" : d.daysLeft === 1 ? "Due tomorrow" : `Due in ${d.daysLeft} days`, ref: d.id });
      start += len + 15;
    }
    if (g.end - start >= 30) free.push({ kind: "free", start: toHHMM(start), end: toHHMM(g.end), title: "Free time", detail: duration(g.end - start) });
  }
  const freeMinutes = usable.reduce((n, g) => n + (g.end - g.start), 0);

  for (const d of dueSoon.slice(0, 3)) {
    const slot = study.find((s) => s.ref === d.id);
    const when = d.daysLeft === 0 ? "is due today" : d.daysLeft === 1 ? "is due tomorrow" : `is due in ${d.daysLeft} days`;
    if (d.daysLeft > 3) continue;
    nudges.push({
      tone: d.daysLeft <= 1 ? "warn" : "info",
      text: `${d.moduleCode ? `${d.moduleCode}: ` : ""}${d.title} ${when}.${slot ? ` We kept ${clock(slot.start)} to ${clock(slot.end)} free for it.` : classMinutes >= 240 ? " Today is packed, so plan time this evening." : ""}`,
    });
  }
  if (classMinutes >= 300) nudges.push({ tone: "info", text: `Heavy day: ${duration(classMinutes)} of classes. Take a proper lunch break.` });
  if (input.now) {
    const now = toMin(input.now);
    const upcoming = classes.find((c) => c.start >= now);
    if (upcoming) {
      const s = input.sessions.find((x) => x.id === upcoming.ref)!;
      const mins = upcoming.start - now;
      nudges.push({ tone: "good", text: `Next up: ${s.moduleCode} ${s.sessionType ?? "class"} at ${clock(toHHMM(upcoming.start))}${s.status === "online" ? " (online)" : s.room ? ` in ${s.room}` : ""}${mins <= 120 ? `, in ${duration(mins)}` : ""}.` });
    } else if (classes.length) {
      nudges.push({ tone: "good", text: "You're done with classes for today." });
    }
  }
  if (!clashes.length && !nudges.some((n) => n.tone === "warn") && classes.length) nudges.push({ tone: "good", text: "No clashes today." });

  const all = [...blocks, ...study, ...free].sort((a, b) => a.start.localeCompare(b.start) || order(a) - order(b));
  return { date, blocks: all, clashes, nudges, classMinutes, freeMinutes, dueSoon };
}

const order = (b: Block) => ({ class: 0, personal: 1, study: 2, free: 3 })[b.kind];

/** Dates for the day picker: today and the next six days. */
export function plannerDates(today: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i));
}
