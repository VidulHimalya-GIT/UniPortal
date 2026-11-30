import Papa from "papaparse";

/** Parse an uploaded CSV (the agreed template) into rows of cells. */
export function parseCsv(text: string): string[][] {
  const out = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: false });
  return out.data;
}

/** Issues list for sheet owners, as CSV. */
export function issuesToCsv(issues: { row: number | null; column: string | null; value?: string; message: string }[]) {
  return Papa.unparse({
    fields: ["Row", "Column", "Value", "Problem"],
    data: issues.map((i) => [i.row ?? "", i.column ?? "", i.value ?? "", i.message]),
  });
}
