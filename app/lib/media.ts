// Media paths are stored in the database relative to the media folder,
// e.g. "paintings/IMG_3675.jpg". The public URL is MEDIA_BASE_URL + "/" + path.
// Full URLs (http...) and site-local paths ("/images/...") are returned unchanged,
// so older rows keep working.

export const DEFAULT_MEDIA_BASE_URL = "https://sqcf.dndlab.xyz/media";

export function mediaBaseUrl(): string {
  return (process.env.MEDIA_BASE_URL || DEFAULT_MEDIA_BASE_URL).replace(/\/+$/, "");
}

export function mediaUrl(path: string | null | undefined, base: string = mediaBaseUrl()): string {
  if (!path) return "";
  if (/^(https?:)?\/\//.test(path) || path.startsWith("/") || path.startsWith("data:")) return path;
  return `${base}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

const VIDEO_EXT = ["mp4", "webm", "mov", "m4v"];
const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "avif"];
export const ALLOWED_EXT = [...IMAGE_EXT, ...VIDEO_EXT, "pdf"];
export const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024 + 64 * 1024 * 1024; // 1 GB + headroom

export function mediaKind(path: string | null | undefined): "image" | "video" | "pdf" | "none" | "other" {
  if (!path) return "none";
  const ext = path.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (ext === "pdf") return "pdf";
  return "other";
}

/** Replace media paths in a DB record with full URLs (used by the public read API). */
export function withMediaUrls<T extends Record<string, any>>(record: T): T {
  if (!record || typeof record !== "object") return record;
  const out: Record<string, any> = { ...record };
  if (typeof out.imageUrl === "string") out.imageUrl = mediaUrl(out.imageUrl);
  return out as T;
}
