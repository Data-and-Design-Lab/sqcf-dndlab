import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { MAX_UPLOAD_BYTES } from "@/lib/media";
import { appendChunk, cleanupStaleUploads, completeUpload, uploadsEnabled } from "@/lib/mediaStore";

export const dynamic = "force-dynamic";

// Chunked upload, see lib/mediaStore.ts.
//   POST ?uploadId=<uuid>&offset=<bytes already sent>   body = next chunk (raw bytes)
//   POST ?uploadId=<uuid>&complete=1                    body = { folder, filename, size }
export async function POST(req: NextRequest) {
  const denied = requireAdmin();
  if (denied) return denied;
  if (!uploadsEnabled()) {
    return Response.json(
      { error: "Uploads only work on the live site (sqcf.dndlab.xyz). This machine has no media folder." },
      { status: 501 }
    );
  }

  const q = req.nextUrl.searchParams;
  const uploadId = q.get("uploadId") ?? "";

  try {
    if (q.get("complete")) {
      const { folder, filename, size } = await req.json();
      const path = await completeUpload(uploadId, String(folder ?? ""), String(filename ?? ""), Number(size));
      cleanupStaleUploads().catch(() => {});
      return Response.json({ path });
    }

    if (!req.body) return Response.json({ error: "Empty chunk" }, { status: 400 });
    const offset = Number(q.get("offset") ?? "0");
    const r = await appendChunk(uploadId, offset, req.body, MAX_UPLOAD_BYTES);
    if (!r.ok) return Response.json({ error: "Offset mismatch", size: r.size }, { status: 409 });
    return Response.json({ size: r.size });
  } catch (e: any) {
    console.error("[admin] upload failed", e);
    return Response.json({ error: e.message ?? "Upload failed" }, { status: 400 });
  }
}
