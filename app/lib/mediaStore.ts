// Server-only: reads/writes the media folder on disk (MEDIA_DIR).
// On the production server MEDIA_DIR=/media inside the container, mounted from /srv/sqcf-media.
// On laptops/PCs MEDIA_DIR is normally unset: uploads are only done on the live site.
import { promises as fs, createWriteStream } from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { ALLOWED_EXT, mediaKind } from "./media";

const TMP = ".uploads";

export function mediaDir(): string | null {
  return process.env.MEDIA_DIR ? path.resolve(process.env.MEDIA_DIR) : null;
}

export function uploadsEnabled(): boolean {
  return !!mediaDir();
}

/** Clean one folder or file name: letters, digits, dot, dash, underscore. */
export function cleanSegment(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 120);
}

export function cleanFolder(folder: string): string {
  return folder.split("/").map(cleanSegment).filter(Boolean).join("/");
}

/** Resolve a relative media path to an absolute path, refusing anything outside MEDIA_DIR. */
export function resolveSafe(rel: string): string {
  const root = mediaDir();
  if (!root) throw new Error("Media storage is not configured on this machine (MEDIA_DIR).");
  const abs = path.resolve(root, rel);
  if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error("Invalid path");
  if (rel !== "." && rel.split("/").some((seg) => seg.startsWith("."))) throw new Error("Invalid path");
  return abs;
}

export interface MediaEntry {
  name: string;
  path: string;
  size: number;
  modified: string;
  kind: ReturnType<typeof mediaKind>;
}

export async function listMedia(dir: string): Promise<{ dirs: string[]; files: MediaEntry[] }> {
  const rel = cleanFolder(dir);
  const abs = resolveSafe(rel || ".");
  let entries: import("fs").Dirent[] = [];
  try {
    entries = await fs.readdir(abs, { withFileTypes: true });
  } catch (e: any) {
    if (e.code === "ENOENT") return { dirs: [], files: [] };
    throw e;
  }
  const dirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort();
  const files: MediaEntry[] = [];
  for (const e of entries) {
    if (!e.isFile() || e.name.startsWith(".")) continue;
    const st = await fs.stat(path.join(abs, e.name));
    const p = rel ? `${rel}/${e.name}` : e.name;
    files.push({ name: e.name, path: p, size: st.size, modified: st.mtime.toISOString(), kind: mediaKind(e.name) });
  }
  files.sort((a, b) => b.modified.localeCompare(a.modified));
  return { dirs, files };
}

// ---------- chunked uploads ----------
// The browser sends the file in pieces (POST with ?offset=N). Each piece is appended
// to MEDIA_DIR/.uploads/<id>.part. The last call moves it to its final place.
// Small requests survive proxies and timeouts, and a 1 GB video never sits in memory.

function partPath(uploadId: string): string {
  if (!/^[a-f0-9-]{36}$/.test(uploadId)) throw new Error("Bad upload id");
  const root = mediaDir();
  if (!root) throw new Error("Media storage is not configured on this machine (MEDIA_DIR).");
  return path.join(root, TMP, `${uploadId}.part`);
}

export async function appendChunk(uploadId: string, offset: number, body: ReadableStream<Uint8Array>, maxBytes: number) {
  const part = partPath(uploadId);
  await fs.mkdir(path.dirname(part), { recursive: true });
  const current = await fs.stat(part).then((s) => s.size).catch(() => 0);
  if (current !== offset) return { ok: false as const, size: current };
  if (offset > maxBytes) throw new Error("File too large");
  await pipeline(Readable.fromWeb(body as any), createWriteStream(part, { flags: "a" }));
  const size = (await fs.stat(part)).size;
  if (size > maxBytes) {
    await fs.rm(part, { force: true });
    throw new Error("File too large");
  }
  return { ok: true as const, size };
}

export async function completeUpload(uploadId: string, folder: string, filename: string, expectedSize: number): Promise<string> {
  const part = partPath(uploadId);
  const size = (await fs.stat(part)).size;
  if (size !== expectedSize) throw new Error(`Upload incomplete (${size} of ${expectedSize} bytes)`);

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.includes(ext)) {
    await fs.rm(part, { force: true });
    throw new Error(`File type .${ext} is not allowed`);
  }
  const dir = cleanFolder(folder) || "uploads";
  const base = cleanSegment(filename.replace(/\.[^.]+$/, "")) || "file";
  await fs.mkdir(resolveSafe(dir), { recursive: true });

  // Never overwrite: add -1, -2, ... if the name is taken.
  for (let i = 0; i < 1000; i++) {
    const name = i === 0 ? `${base}.${ext}` : `${base}-${i}.${ext}`;
    const rel = `${dir}/${name}`;
    const dest = resolveSafe(rel);
    try {
      await fs.link(part, dest); // fails if dest exists -> atomic "create if missing"
      await fs.rm(part, { force: true });
      await fs.chmod(dest, 0o644).catch(() => {});
      return rel;
    } catch (e: any) {
      if (e.code === "EEXIST") continue;
      if (e.code === "EPERM" || e.code === "ENOTSUP") {
        // Filesystems without hard links: fall back to rename after an existence check.
        if (await fs.stat(dest).then(() => true, () => false)) continue;
        await fs.rename(part, dest);
        return rel;
      }
      throw e;
    }
  }
  throw new Error("Could not find a free file name");
}

export async function deleteMediaFile(rel: string): Promise<void> {
  const abs = resolveSafe(rel);
  const st = await fs.stat(abs);
  if (!st.isFile()) throw new Error("Not a file");
  await fs.rm(abs);
}

/** Remove half-finished uploads older than a day. */
export async function cleanupStaleUploads(): Promise<void> {
  const root = mediaDir();
  if (!root) return;
  const dir = path.join(root, TMP);
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const n of names) {
    const p = path.join(dir, n);
    const st = await fs.stat(p).catch(() => null);
    if (st && st.mtimeMs < cutoff) await fs.rm(p, { force: true });
  }
}
