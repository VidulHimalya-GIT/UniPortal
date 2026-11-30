import { eq, isNotNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { withActor } from "@/db/actor";
import type { Dataset, SyncIssue } from "@/db/schema";
import { DATASET_DEFS, RefError, SYNC_ORDER, type RefMaps } from "./datasets";
import { headerKey, isEmpty, ParseError } from "./parse";
import { fetchSheetValues } from "./google";

/**
 * What to do with a row that fails validation: "skip" logs it and imports the rest,
 * "fail" rejects the whole run. Header (template) problems always fail the run.
 */
export const BAD_ROW_POLICY: "skip" | "fail" = process.env.SYNC_BAD_ROW_POLICY === "fail" ? "fail" : "skip";

export type ImportInput = {
  dataset: Dataset;
  /** First row is the header row, exactly as in the sheet. */
  values: unknown[][];
  trigger: "scheduled" | "manual" | "upload";
  sourceId?: string;
  fileName?: string;
  actorUserId?: string;
};

type Counts = { rowsRead: number; inserted: number; updated: number; unchanged: number; skipped: number };

/** Validate the header row: every required column must be present exactly once. */
export function mapHeaders(dataset: Dataset, header: unknown[]) {
  const def = DATASET_DEFS[dataset];
  const issues: SyncIssue[] = [];
  const index = new Map<string, number>();
  const lookup = new Map<string, string>();
  for (const [key, col] of Object.entries(def.columns)) {
    lookup.set(key, key);
    for (const a of col.aliases ?? []) lookup.set(a, key);
  }
  header.forEach((h, i) => {
    const key = lookup.get(headerKey(String(h ?? "")));
    if (!key) return; // extra columns are ignored
    if (index.has(key)) issues.push({ row: 1, column: String(h), message: `Column "${key}" appears more than once` });
    else index.set(key, i);
  });
  for (const [key, col] of Object.entries(def.columns)) {
    if (col.required && !index.has(key))
      issues.push({ row: 1, column: key, message: `Required column "${key}" is missing from the header row` });
  }
  return { index, issues };
}

/** Parse and check every data row. Pure: no database access. */
export function parseRows(dataset: Dataset, values: unknown[][]) {
  const def = DATASET_DEFS[dataset];
  const { index, issues: headerIssues } = mapHeaders(dataset, values[0] ?? []);
  if (headerIssues.length) return { headerIssues, rows: [], issues: [] as SyncIssue[], rowsRead: 0 };

  const rows: { rowNumber: number; data: Record<string, unknown> }[] = [];
  const issues: SyncIssue[] = [];
  const seen = new Map<string, number>();
  let rowsRead = 0;

  values.slice(1).forEach((cells, i) => {
    const rowNumber = i + 2; // sheet row number, header is row 1
    if (!cells || cells.every(isEmpty)) return;
    rowsRead++;
    const data: Record<string, unknown> = {};
    const rowIssues: SyncIssue[] = [];
    for (const [key, col] of Object.entries(def.columns)) {
      const at = index.get(key);
      const raw = at === undefined ? undefined : cells[at];
      try {
        data[key] = col.parse(raw);
        if (col.required && (data[key] === null || (Array.isArray(data[key]) && !(data[key] as unknown[]).length)))
          rowIssues.push({ row: rowNumber, column: key, message: `"${key}" is required` });
      } catch (e) {
        if (!(e instanceof ParseError)) throw e;
        rowIssues.push({ row: rowNumber, column: key, value: String(raw ?? ""), message: e.message + (col.help ? ` (${col.help})` : "") });
      }
    }
    const extId = data[def.idColumn] as string | null;
    if (extId) {
      const prev = seen.get(extId.toLowerCase());
      if (prev) rowIssues.push({ row: rowNumber, column: def.idColumn, value: extId, message: `Duplicate ID: also used on row ${prev}` });
      else seen.set(extId.toLowerCase(), rowNumber);
    }
    if (rowIssues.length) issues.push(...rowIssues);
    else rows.push({ rowNumber, data });
  });
  return { headerIssues: [], rows, issues, rowsRead };
}

async function loadRefs(tx: Tx): Promise<RefMaps> {
  const m = (rows: { k: string | null; id: string }[]) => new Map(rows.filter((r) => r.k).map((r) => [r.k!.toLowerCase(), r.id]));
  const [d, p, b, g, st, mo] = await Promise.all([
    tx.select({ k: s.departments.code, id: s.departments.id }).from(s.departments),
    tx.select({ k: s.programmes.externalId, id: s.programmes.id }).from(s.programmes),
    tx.select({ k: s.batches.externalId, id: s.batches.id }).from(s.batches),
    tx.select({ k: s.groups.externalId, id: s.groups.id }).from(s.groups),
    tx.select({ k: s.staff.externalId, id: s.staff.id }).from(s.staff),
    tx.select({ k: s.modules.code, id: s.modules.id }).from(s.modules),
  ]);
  return { departmentsByCode: m(d), programmesByExt: m(p), batchesByExt: m(b), groupsByExt: m(g), staffByExt: m(st), modulesByCode: m(mo) };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const norm = (v: unknown): unknown => {
  if (v instanceof Date) return v.toISOString();
  if (v === undefined) return null;
  return v;
};
const same = (a: unknown, b: unknown) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));

/** Run one import end to end and record it in sync_runs. Never throws for bad data. */
export async function runImport(input: ImportInput) {
  const def = DATASET_DEFS[input.dataset];
  const [run] = await db
    .insert(s.syncRuns)
    .values({
      dataset: input.dataset,
      trigger: input.trigger,
      sourceId: input.sourceId ?? null,
      fileName: input.fileName ?? null,
      triggeredBy: input.actorUserId ?? null,
    })
    .returning();

  const finish = async (status: "succeeded" | "partial" | "failed", counts: Partial<Counts>, issues: SyncIssue[], missing: string[] = []) => {
    const [done] = await db
      .update(s.syncRuns)
      .set({ status, finishedAt: sql`now()`, ...counts, issues, missingFromSource: missing })
      .where(eq(s.syncRuns.id, run.id))
      .returning();
    return done;
  };

  let issues: SyncIssue[] = [];
  try {
    const parsed = parseRows(input.dataset, input.values);
    if (parsed.headerIssues.length) return finish("failed", {}, parsed.headerIssues);
    if (parsed.issues.length && BAD_ROW_POLICY === "fail")
      return finish("failed", { rowsRead: parsed.rowsRead, skipped: parsed.rowsRead }, parsed.issues);

    issues = [...parsed.issues];
    const counts: Counts = { rowsRead: parsed.rowsRead, inserted: 0, updated: 0, unchanged: 0, skipped: 0 };
    const table = def.table as unknown as typeof s.programmes; // all synced tables share id + externalId

    const missing = await withActor({ userId: input.actorUserId, label: `sync:${run.id}` }, async (tx) => {
      const refs = await loadRefs(tx);
      const existing = new Map(
        (await tx.select().from(table).where(isNotNull(table.externalId))).map((r) => [r.externalId!.toLowerCase(), r as Record<string, unknown>]),
      );

      for (const { rowNumber, data } of parsed.rows) {
        let record: Record<string, unknown>;
        let links: { batchIds: string[] } | undefined;
        try {
          record = def.toRecord(data, refs);
          links = def.links?.(data, refs);
        } catch (e) {
          if (e instanceof RefError) {
            issues.push({ row: rowNumber, column: e.column, message: e.message });
            continue;
          }
          if (e instanceof ParseError) {
            issues.push({ row: rowNumber, column: null, message: e.message });
            continue;
          }
          throw e;
        }
        const extId = data[def.idColumn] as string;
        const prev = existing.get(extId.toLowerCase());
        let recordId: string;
        if (!prev) {
          const [ins] = await tx.insert(table).values({ ...record, externalId: extId } as never).returning({ id: table.id });
          recordId = ins.id;
          counts.inserted++;
        } else {
          recordId = prev.id as string;
          const changed = Object.fromEntries(Object.entries(record).filter(([k, v]) => !same(prev[k], v)));
          if (Object.keys(changed).length) {
            await tx.update(table).set({ ...changed, updatedAt: new Date() } as never).where(eq(table.id, recordId));
            counts.updated++;
          } else counts.unchanged++;
          existing.delete(extId.toLowerCase());
        }
        if (links && input.dataset === "modules") {
          await tx.delete(s.batchModules).where(eq(s.batchModules.moduleId, recordId));
          if (links.batchIds.length)
            await tx.insert(s.batchModules).values(links.batchIds.map((batchId) => ({ batchId, moduleId: recordId })));
        }
      }
      if (issues.length && BAD_ROW_POLICY === "fail") throw new AbortImport();
      return [...existing.values()].map((r) => r.externalId as string);
    });

    counts.skipped = counts.rowsRead - counts.inserted - counts.updated - counts.unchanged;
    return finish(issues.length ? "partial" : "succeeded", counts, issues, missing);
  } catch (e) {
    if (e instanceof AbortImport) {
      // Transaction rolled back: nothing was written.
      return finish("failed", { rowsRead: 0 }, issues);
    }
    console.error("Sync run failed", run.id, e);
    return finish("failed", {}, [{ row: null, column: null, message: `Import stopped: ${(e as Error).message}. No changes were saved.` }]);
  }
}

class AbortImport extends Error {}

/** Fetch one configured Google Sheet and import it. */
export async function syncSource(sourceId: string, trigger: "scheduled" | "manual", actorUserId?: string) {
  const [src] = await db.select().from(s.syncSources).where(eq(s.syncSources.id, sourceId));
  if (!src) throw new Error("Sync source not found");
  let values: unknown[][];
  try {
    values = await fetchSheetValues(src.spreadsheetId, src.range);
  } catch (e) {
    const [run] = await db
      .insert(s.syncRuns)
      .values({
        dataset: src.dataset,
        trigger,
        sourceId,
        triggeredBy: actorUserId ?? null,
        status: "failed",
        finishedAt: new Date(),
        issues: [{ row: null, column: null, message: `Could not read the sheet: ${(e as Error).message}` }],
      })
      .returning();
    return run;
  }
  return runImport({ dataset: src.dataset, values, trigger, sourceId, actorUserId });
}

/** Scheduled job: sync every enabled source, parents before children. */
export async function syncAllEnabled() {
  const sources = await db.select().from(s.syncSources).where(eq(s.syncSources.enabled, true));
  sources.sort((a, b) => SYNC_ORDER.indexOf(a.dataset) - SYNC_ORDER.indexOf(b.dataset));
  const results = [];
  for (const src of sources) results.push(await syncSource(src.id, "scheduled"));
  return results;
}

export async function recentRuns(limit = 50) {
  return db.select().from(s.syncRuns).orderBy(sql`${s.syncRuns.startedAt} desc`).limit(limit);
}

