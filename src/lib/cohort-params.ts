const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : undefined);

/** Read ?programme=&batch=&group= safely (ignores anything that isn't a UUID). */
export function cohortParams(sp: Record<string, string | string[] | undefined>) {
  return { programmeId: id(sp.programme), batchId: id(sp.batch), groupId: id(sp.group) };
}
