import { NextRequest } from "next/server";
import prisma from "@/api/prismaClient";
import { requireAdmin } from "@/lib/auth";
import { getCollection, sanitizeRecord } from "@/lib/collections";

export const dynamic = "force-dynamic";

type Ctx = { params: { collection: string } };

function delegateFor(model: string): any {
  return (prisma as any)[model];
}

// List every record of a category (newest first).
export async function GET(_req: NextRequest, { params }: Ctx) {
  const denied = requireAdmin();
  if (denied) return denied;
  const c = getCollection(params.collection);
  if (!c) return Response.json({ error: "Unknown category" }, { status: 404 });

  const items = await delegateFor(c.model).findMany({
    where: c.where ?? {},
    orderBy: { createdAt: "desc" },
  });
  return Response.json(items);
}

// Create one record.
export async function POST(req: NextRequest, { params }: Ctx) {
  const denied = requireAdmin();
  if (denied) return denied;
  const c = getCollection(params.collection);
  if (!c) return Response.json({ error: "Unknown category" }, { status: 404 });

  const data = sanitizeRecord(c, await req.json());
  if (!data.title) return Response.json({ error: "Title is required" }, { status: 400 });
  try {
    const created = await delegateFor(c.model).create({ data });
    return Response.json(created, { status: 201 });
  } catch (e: any) {
    console.error("[admin] create failed", e);
    return Response.json({ error: e.message ?? "Could not save" }, { status: 500 });
  }
}
