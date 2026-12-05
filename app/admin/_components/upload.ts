"use client";

// Sends a file to /api/admin/media/upload in 16 MB pieces with progress and retries.
// Returns the stored relative path, e.g. "paintings/boat-in-moonlight.jpg".

const CHUNK = 16 * 1024 * 1024;

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function postChunk(url: string, body: Blob, onProgress: (loaded: number) => void, signal?: AbortSignal) {
  return new Promise<{ status: number; json: any }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => {
      let json: any = {};
      try { json = JSON.parse(xhr.responseText); } catch {}
      resolve({ status: xhr.status, json });
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(body);
  });
}

export async function uploadFile(
  file: File,
  folder: string,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal
): Promise<string> {
  if (file.size === 0) throw new Error("This file is empty");
  const id = uuid();
  let offset = 0;
  let failures = 0;

  while (offset < file.size) {
    const piece = file.slice(offset, offset + CHUNK);
    try {
      const r = await postChunk(
        `/api/admin/media/upload?uploadId=${id}&offset=${offset}`,
        piece,
        (loaded) => onProgress(Math.min(0.99, (offset + loaded) / file.size)),
        signal
      );
      if (r.status === 409 && typeof r.json.size === "number") { offset = r.json.size; continue; }
      if (r.status >= 400) throw Object.assign(new Error(r.json.error || `Upload failed (${r.status})`), { fatal: r.status < 500 });
      offset = r.json.size;
      failures = 0;
    } catch (e: any) {
      if (e.name === "AbortError" || e.fatal || ++failures > 3) throw e;
      await new Promise((res) => setTimeout(res, 1500 * failures));
    }
  }

  const res = await fetch(`/api/admin/media/upload?uploadId=${id}&complete=1`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder, filename: file.name, size: file.size }),
    signal,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Upload failed");
  onProgress(1);
  return json.path as string;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
