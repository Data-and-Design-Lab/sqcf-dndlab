"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiChevronRight, FiCopy, FiExternalLink, FiFolder, FiFolderPlus, FiTrash2, FiUploadCloud, FiSearch, FiCheck } from "react-icons/fi";
import { useAdmin } from "./AdminContext";
import { MediaThumb } from "./MediaThumb";
import { Button, ConfirmDialog } from "./Dialogs";
import { formatBytes, uploadFile } from "./upload";

interface Entry { name: string; path: string; size: number; modified: string; kind: string }
interface Upload { id: number; name: string; progress: number; error?: string; done?: boolean }

export function MediaBrowser({
  initialDir = "",
  onPick,
}: {
  initialDir?: string;
  onPick?: (path: string) => void; // when set, works as a picker
}) {
  const { uploadsEnabled, toast, mediaUrl } = useAdmin();
  const [dir, setDir] = useState(initialDir);
  const [dirs, setDirs] = useState<string[]>([]);
  const [files, setFiles] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [toDelete, setToDelete] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/admin/media?dir=${encodeURIComponent(dir)}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) setError(json.error || "Could not load media");
    else { setDirs(json.dirs); setFiles(json.files); }
    setLoading(false);
  }, [dir]);

  useEffect(() => { load(); }, [load]);

  const startUploads = async (list: FileList | File[]) => {
    const target = dir || "uploads";
    for (const file of Array.from(list)) {
      const id = Date.now() + Math.random();
      setUploads((u) => [...u, { id, name: file.name, progress: 0 }]);
      try {
        const path = await uploadFile(file, target, (p) =>
          setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x)))
        );
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: 1, done: true } : x)));
        toast(`Uploaded ${path}`);
      } catch (e: any) {
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, error: e.message } : x)));
        toast(`${file.name}: ${e.message}`, "error");
      }
    }
    if (!dir) setDir(target);
    else load();
    setTimeout(() => setUploads((u) => u.filter((x) => !x.done)), 2500);
  };

  const newFolder = () => {
    const name = window.prompt("New folder name (letters, numbers, - or _):");
    if (!name) return;
    const clean = name.trim().replace(/[^\w\-]+/g, "-").replace(/^-+|-+$/g, "");
    if (!clean) return;
    setDir(dir ? `${dir}/${clean}` : clean);
    toast("Folder will be created when you upload the first file into it.", "info");
  };

  const copy = async (e: Entry) => {
    await navigator.clipboard.writeText(mediaUrl(e.path));
    setCopied(e.path);
    setTimeout(() => setCopied(null), 1500);
  };

  const doDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/media?path=${encodeURIComponent(toDelete.path)}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    setDeleting(false);
    if (!res.ok) toast(json.error || "Could not delete", "error");
    else { toast("File deleted"); setToDelete(null); load(); }
  };

  const shown = useMemo(
    () => files.filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase())),
    [files, query]
  );
  const crumbs = dir ? dir.split("/") : [];

  if (!uploadsEnabled) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-600">
        The media library lives on the server. Open{" "}
        <a className="font-medium text-zinc-900 underline" href="https://sqcf.dndlab.xyz/admin/media" target="_blank">
          sqcf.dndlab.xyz/admin/media
        </a>{" "}
        to browse and upload files. You can still type a path like <code>paintings/IMG_3675.jpg</code> into a record.
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) startUploads(e.dataTransfer.files); }}
      className={`relative ${dragging ? "ring-2 ring-amber-400 ring-offset-4 rounded-xl" : ""}`}
    >
      {/* toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <nav className="flex min-w-0 flex-1 items-center gap-1 text-sm">
          <button onClick={() => setDir("")} className={`rounded px-1.5 py-0.5 hover:bg-zinc-100 ${dir ? "text-zinc-500" : "font-semibold"}`}>
            Media
          </button>
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              <FiChevronRight className="text-zinc-400" />
              <button
                onClick={() => setDir(crumbs.slice(0, i + 1).join("/"))}
                className={`rounded px-1.5 py-0.5 hover:bg-zinc-100 ${i === crumbs.length - 1 ? "font-semibold" : "text-zinc-500"}`}
              >
                {c}
              </button>
            </span>
          ))}
        </nav>
        <label className="relative">
          <FiSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter files"
            className="w-44 rounded-lg border border-zinc-300 py-1.5 pl-8 pr-3 text-sm focus:border-zinc-500 focus:outline-none"
          />
        </label>
        <Button variant="outline" onClick={newFolder}><FiFolderPlus /> Folder</Button>
        <Button onClick={() => inputRef.current?.click()}><FiUploadCloud /> Upload{dir ? "" : " to /uploads"}</Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,video/*,application/pdf"
          className="hidden"
          onChange={(e) => { if (e.target.files?.length) startUploads(e.target.files); e.target.value = ""; }}
        />
      </div>

      {uploads.length > 0 && (
        <ul className="mb-4 space-y-2">
          {uploads.map((u) => (
            <li key={u.id} className="rounded-lg bg-white p-3 text-sm ring-1 ring-zinc-200">
              <div className="flex justify-between gap-4">
                <span className="truncate">{u.name}</span>
                <span className={u.error ? "text-red-600" : "text-zinc-500"}>
                  {u.error ? u.error : u.done ? "Done" : `${Math.round(u.progress * 100)}%`}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded bg-zinc-100">
                <div className={`h-full ${u.error ? "bg-red-400" : "bg-amber-500"}`} style={{ width: `${u.progress * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {dirs.length > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {dirs.map((d) => (
            <button
              key={d}
              onClick={() => setDir(dir ? `${dir}/${d}` : d)}
              className="flex items-center gap-2 rounded-lg bg-white px-3 py-2.5 text-left text-sm ring-1 ring-zinc-200 hover:ring-zinc-400"
            >
              <FiFolder className="shrink-0 text-amber-500" /> <span className="truncate">{d}</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-zinc-500">Loading…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500">
          {files.length ? "No files match the filter." : "No files here yet. Drag & drop files here or click Upload."}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {shown.map((f) => (
            <li key={f.path} className="group overflow-hidden rounded-lg bg-white ring-1 ring-zinc-200">
              <button
                type="button"
                onClick={() => (onPick ? onPick(f.path) : window.open(mediaUrl(f.path), "_blank"))}
                className="block aspect-square w-full"
                title={onPick ? "Use this file" : "Open"}
              >
                <MediaThumb path={f.path} size="fill" className="!rounded-none !ring-0" />
              </button>
              <div className="p-2">
                <div className="truncate text-xs font-medium" title={f.name}>{f.name}</div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>{formatBytes(f.size)}</span>
                  {!onPick && (
                    <span className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                      <button onClick={() => copy(f)} title="Copy link" className="rounded p-1 hover:bg-zinc-100">
                        {copied === f.path ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
                      </button>
                      <a href={mediaUrl(f.path)} target="_blank" title="Open" className="rounded p-1 hover:bg-zinc-100"><FiExternalLink /></a>
                      <button onClick={() => setToDelete(f)} title="Delete" className="rounded p-1 text-red-600 hover:bg-red-50"><FiTrash2 /></button>
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete file?"
          message={<>Permanently delete <strong>{toDelete.path}</strong> from the server? This cannot be undone. Files still used by a record cannot be deleted.</>}
          onConfirm={doDelete}
          onClose={() => setToDelete(null)}
          busy={deleting}
        />
      )}
    </div>
  );
}
