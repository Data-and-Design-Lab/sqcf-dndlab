import Link from "next/link";
import prisma from "@/api/prismaClient";
import { COLLECTIONS, GROUPS } from "@/lib/collections";

export const dynamic = "force-dynamic";

async function counts(): Promise<Record<string, number>> {
  const entries = await Promise.all(
    COLLECTIONS.map(async (c) => {
      try {
        return [c.key, await (prisma as any)[c.model].count({ where: c.where ?? {} })] as const;
      } catch {
        return [c.key, -1] as const; // table missing or unreadable
      }
    })
  );
  return Object.fromEntries(entries);
}

export default async function Dashboard() {
  const n = await counts();
  const total = Object.values(n).filter((x) => x > 0).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-zinc-500">{total} records across {COLLECTIONS.length} categories. Click a category to add, edit or delete.</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g}>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">{g}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {COLLECTIONS.filter((c) => c.group === g).map((c) => (
              <Link
                key={c.key}
                href={`/admin/${c.key}`}
                className="group rounded-xl bg-white p-4 ring-1 ring-zinc-200 transition hover:shadow-sm hover:ring-zinc-400"
              >
                <div className="text-sm text-zinc-600 group-hover:text-zinc-900">{c.label}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">
                  {n[c.key] < 0 ? <span className="text-sm font-normal text-red-600">error</span> : n[c.key]}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
