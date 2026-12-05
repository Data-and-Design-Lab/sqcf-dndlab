import { NextRequest } from "next/server";
import prisma from "@/api/prismaClient";
import { requireAdmin } from "@/lib/auth";
import { Collection, getCollection, sanitizeRecord } from "@/lib/collections";

export const dynamic = "force-dynamic";

type Ctx = { params: { collection: string; id: string } };

type Found = { error: null; c: Collection; delegate: any; item: any } | { error: Response };

async function findInCollection(params: Ctx["params"]): Promise<Found> {
  const c = getCollection(params.collection);
  if (!c) return { error: Response.json({ error: "Unknown category" }, { status: 404 }) };
  const delegate = (prisma as any)[c.model];
  const item = await delegate.findFirst({ where: { id: params.id, ...(c.where ?? {}) } });
  if (!item) return { error: Response.json({ error: "Not found" }, { status: 404 }) };
  return { error: null, c, delegate, item };
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const denied = requireAdmin();
  if (denied) return denied;
  const r = await findInCollection(params);
  if (r.error) return r.error;
  return Response.json(r.item);
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const denied = requireAdmin();
  if (denied) return denied;
  const r = await findInCollection(params);
  if (r.error) return r.error;

  const data = sanitizeRecord(r.c, await req.json());
  if (!data.title) return Response.json({ error: "Title is required" }, { status: 400 });
  try {
    const updated = await r.delegate.update({ where: { id: params.id }, data });
    return Response.json(updated);
  } catch (e: any) {
    console.error("[admin] update failed", e);
    return Response.json({ error: e.message ?? "Could not save" }, { status: 500 });
  }
}

// Deletes the database record only. The media file stays in the library
// (it may be used elsewhere); remove it from the Media page if needed.
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const denied = requireAdmin();
  if (denied) return denied;
  const r = await findInCollection(params);
  if (r.error) return r.error;
  await r.delegate.delete({ where: { id: params.id } });
  return Response.json({ ok: true });
}
