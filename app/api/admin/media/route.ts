import { NextRequest } from "next/server";
import prisma from "@/api/prismaClient";
import { requireAdmin } from "@/lib/auth";
import { mediaModels } from "@/lib/collections";
import { deleteMediaFile, listMedia, uploadsEnabled } from "@/lib/mediaStore";

export const dynamic = "force-dynamic";

const notHere = () =>
  Response.json(
    { error: "The media library is only available on the live server (sqcf.dndlab.xyz)." },
    { status: 501 }
  );

// GET /api/admin/media?dir=paintings  -> { dirs, files }
export async function GET(req: NextRequest) {
  const denied = requireAdmin();
  if (denied) return denied;
  if (!uploadsEnabled()) return notHere();
  try {
    return Response.json(await listMedia(req.nextUrl.searchParams.get("dir") ?? ""));
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}

/** How many records point at this file. */
async function usageCount(path: string): Promise<number> {
  let n = 0;
  for (const { model, fields } of mediaModels()) {
    for (const f of fields) n += await (prisma as any)[model].count({ where: { [f]: path } });
  }
  return n;
}

// DELETE /api/admin/media?path=paintings/x.jpg  (refused while a record still uses it)
export async function DELETE(req: NextRequest) {
  const denied = requireAdmin();
  if (denied) return denied;
  if (!uploadsEnabled()) return notHere();
  const path = req.nextUrl.searchParams.get("path") ?? "";
  if (!path) return Response.json({ error: "Missing path" }, { status: 400 });
  const used = await usageCount(path);
  if (used > 0) {
    return Response.json(
      { error: `This file is used by ${used} record${used > 1 ? "s" : ""}. Change or delete ${used > 1 ? "them" : "it"} first.` },
      { status: 409 }
    );
  }
  try {
    await deleteMediaFile(path);
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: e.code === "ENOENT" ? "File not found" : e.message }, { status: 400 });
  }
}
