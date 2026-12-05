// Order of records on the public pages: the order they were added (oldest first),
// so a new record appears at the end and editing a record doesn't move it.
// Without an explicit order Postgres returns rows in storage order, which changes on every update.
export const PUBLIC_ORDER = [{ createdAt: "asc" as const }, { id: "asc" as const }];
