import { sql } from "drizzle-orm";
import { db } from "./index";

/**
 * Who is making a change: a signed-in user, a system process label such as
 * "sync:<runId>" or "seed", or both (an admin who started a sync).
 */
export type Actor = { userId?: string; label?: string };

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
