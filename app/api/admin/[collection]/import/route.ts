import { NextRequest } from "next/server";
import prisma from "@/api/prismaClient";
import { requireAdmin } from "@/lib/auth";
import { getCollection, sanitizeRecord } from "@/lib/collections";

export const dynamic = "force-dynamic";

// Bulk create from CSV rows (already mapped to fields in the browser).
// Rows whose title + image match an existing record are skipped, so importing
// the same file twice does not create duplicates. All-or-nothing.
export async function POST(req: NextRequest, { params }: { params: { collection: string } }) {
  const denied = requireAdmin();
  if (denied) return denied;
  const c = getCollection(params.collection);
  if (!c) return Response.json({ error: "Unknown category" }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.rows)) return Response.json({ error: "Expected { rows: [...] }" }, { status: 400 });

  const delegate = (prisma as any)[c.model];
  const existing: { title: string; imageUrl: string }[] = await delegate.findMany({
    where: c.where ?? {},
    select: { title: true, imageUrl: true },
  });
  const keyOf = (r: { title?: unknown; imageUrl?: unknown }) =>
    `${String(r.title ?? "").trim().toLowerCase()}|${String(r.imageUrl ?? "").trim().toLowerCase()}`;
  const seen = new Set(existing.map(keyOf));

  const toCreate: Record<string, unknown>[] = [];
  let skipped = 0;
  const invalid: number[] = [];
  body.rows.forEach((raw: Record<string, unknown>, i: number) => {
    const data = sanitizeRecord(c, raw);
    if (!data.title) return invalid.push(i + 1);
    const k = keyOf(data);
    if (seen.has(k)) return skipped++;
    seen.add(k);
    toCreate.push(data);
  });

  if (invalid.length) {
    return Response.json({ error: `Rows without a title: ${invalid.join(", ")}` }, { status: 400 });
  }
  try {
    await prisma.$transaction(toCreate.map((data) => delegate.create({ data })));
  } catch (e: any) {
    console.error("[admin] import failed", e);
    return Response.json({ error: e.message ?? "Import failed — nothing was saved" }, { status: 500 });
  }
  return Response.json({ created: toCreate.length, skipped });
}
