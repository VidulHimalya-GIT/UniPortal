import { sql } from "drizzle-orm";
import { db } from "./index";

export type Actor =
  /** A signed-in person. */
  | { userId: string; label?: string }
  /** A system process such as the Sheets sync, e.g. "sync:<runId>" or "seed". */
  | { userId?: undefined; label: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Run writes in a transaction tagged with who is making them. The audit_row()
 * trigger reads these settings, so every change in audit_log is attributable.
 * Always use this for writes to audited tables.
 */
export async function withActor<T>(actor: Actor, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.actor_user_id', ${actor.userId ?? ""}, true), set_config('app.actor_label', ${actor.label ?? ""}, true)`,
    );
    return fn(tx);
  });
}
