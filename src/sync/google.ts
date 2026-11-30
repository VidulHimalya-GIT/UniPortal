import { GoogleAuth } from "google-auth-library";

/**
 * Reads a sheet range with a Google service account (read-only scope).
 * Share each department sheet with the service account's email as a Viewer.
 * Set GOOGLE_SERVICE_ACCOUNT_JSON to the key file contents (raw JSON or base64).
 */
let auth: GoogleAuth | undefined;
function getAuth() {
  if (auth) return auth;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  auth = new GoogleAuth({ credentials: JSON.parse(json), scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"] });
  return auth;
}

export async function fetchSheetValues(spreadsheetId: string, range: string): Promise<unknown[][]> {
  const client = await getAuth().getClient();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;
  const res = await client.request<{ values?: unknown[][] }>({ url });
  return res.data.values ?? [];
}
