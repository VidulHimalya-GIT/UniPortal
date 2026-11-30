"use server";

import { refresh } from "next/cache";
import { eq } from "drizzle-orm";
import { schema as s } from "@/db";
import { withActor } from "@/db/actor";
import { DATASETS, type Dataset } from "@/db/schema";
import { requireRole, SYNC_ADMIN_ROLES } from "@/lib/authz";
import { parseCsv } from "@/sync/csv";
import { runImport, syncSource } from "@/sync/run";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function runSourceNow(formData: FormData) {
  const user = await requireRole(SYNC_ADMIN_ROLES);
  await syncSource(String(formData.get("sourceId")), "manual", user.id);
  refresh();
}

export async function uploadTemplate(formData: FormData) {
  const user = await requireRole(SYNC_ADMIN_ROLES);
  const dataset = String(formData.get("dataset")) as Dataset;
  const file = formData.get("file");
  if (!DATASETS.includes(dataset)) throw new Error("Pick a dataset");
  if (!(file instanceof File) || file.size === 0) throw new Error("Choose a CSV file");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 5 MB");
  const values = parseCsv(await file.text());
  await runImport({ dataset, values, trigger: "upload", fileName: file.name, actorUserId: user.id });
  refresh();
}

/** Accepts a full Google Sheets URL or a bare spreadsheet ID. */
function spreadsheetIdFrom(input: string) {
  const m = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : input.trim();
}

export async function addSource(formData: FormData) {
  const user = await requireRole(["system_admin"]);
  const dataset = String(formData.get("dataset")) as Dataset;
  if (!DATASETS.includes(dataset)) throw new Error("Pick a dataset");
  await withActor({ userId: user.id }, (tx) =>
    tx.insert(s.syncSources).values({
      name: String(formData.get("name") || dataset),
      dataset,
      spreadsheetId: spreadsheetIdFrom(String(formData.get("sheet") ?? "")),
      range: String(formData.get("range") || "Sheet1"),
      ownerEmail: String(formData.get("ownerEmail") || "") || null,
    }),
  );
  refresh();
}

export async function toggleSource(formData: FormData) {
  const user = await requireRole(["system_admin"]);
  const id = String(formData.get("sourceId"));
  const enabled = formData.get("enabled") === "true";
  await withActor({ userId: user.id }, (tx) => tx.update(s.syncSources).set({ enabled }).where(eq(s.syncSources.id, id)));
  refresh();
}
