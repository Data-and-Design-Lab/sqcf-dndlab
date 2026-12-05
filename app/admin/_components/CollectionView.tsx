"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FiEdit2, FiPlus, FiSearch, FiTrash2, FiUpload, FiChevronLeft, FiChevronRight, FiRefreshCw } from "react-icons/fi";
import { allFields, getCollection } from "@/lib/collections";
import { useAdmin } from "./AdminContext";
import { Button, ConfirmDialog } from "./Dialogs";
import { MediaThumb } from "./MediaThumb";
import { RecordForm } from "./RecordForm";
import { ImportDialog } from "./ImportDialog";

type Row = Record<string, any>;
type SortKey = "newest" | "oldest" | "title" | "updated";
const PAGE = 25;

export function CollectionView({ collectionKey }: { collectionKey: string }) {
  const collection = getCollection(collectionKey)!;
  const { toast } = useAdmin();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Row | null | undefined>(undefined); // undefined = closed, null = new
  const [importing, setImporting] = useState(false);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fieldLabel = useMemo(() => Object.fromEntries(allFields(collection).map((f) => [f.name, f.label.replace(/ \(English\)$/, "")])), [collection]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await fetch(`/api/admin/${collection.key}`, { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok) setLoadError(json?.error || "Could not load records");
    else setRows(json);
    setLoading(false);
  }, [collection.key]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(0); }, [query, sort]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = !q
      ? rows
      : rows.filter((r) =>
          Object.entries(r).some(([k, v]) => k !== "id" && (Array.isArray(v) ? v.join(" ") : String(v ?? "")).toLowerCase().includes(q))
        );
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "title": return String(a.title).localeCompare(String(b.title));
        case "oldest": return String(a.createdAt).localeCompare(String(b.createdAt));
        case "updated": return String(b.updatedAt).localeCompare(String(a.updatedAt));
        default: return String(b.createdAt).localeCompare(String(a.createdAt));
      }
    });
    return list;
  }, [rows, query, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE);

  const onSaved = (rec: Row) => {
    setRows((list) => (list.some((r) => r.id === rec.id) ? list.map((r) => (r.id === rec.id ? rec : r)) : [rec, ...list]));
    setEditing(undefined);
  };

  const doDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/${collection.key}/${toDelete.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) { toast("Could not delete", "error"); return; }
    setRows((list) => list.filter((r) => r.id !== toDelete.id));
    setToDelete(null);
    toast("Deleted");
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{collection.group}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{collection.label}</h1>
          <p className="text-sm text-zinc-500">{loading ? "Loading…" : `${rows.length} ${rows.length === 1 ? "record" : "records"}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setImporting(true)}><FiUpload /> Import CSV</Button>
          <Button onClick={() => setEditing(null)}><FiPlus /> Add {collection.singular}</Button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[14rem] flex-1">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, tags, year…"
            className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-zinc-500 focus:outline-none"
          />
        </label>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
          aria-label="Sort"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="updated">Recently edited</option>
          <option value="title">Title A–Z</option>
        </select>
        <Button variant="outline" onClick={load} title="Reload"><FiRefreshCw /></Button>
      </div>

      {loadError ? (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{loadError}</p>
      ) : !loading && rows.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-zinc-300 bg-white py-16 text-center">
          <p className="font-medium">No {collection.label.toLowerCase()} yet</p>
          <p className="mt-1 text-sm text-zinc-500">Add one by hand or import a CSV.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}><FiUpload /> Import CSV</Button>
            <Button onClick={() => setEditing(null)}><FiPlus /> Add {collection.singular}</Button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="w-20 px-4 py-3"></th>
                  <th className="px-4 py-3">Title</th>
                  {collection.listColumns.map((c) => <th key={c} className="hidden px-4 py-3 md:table-cell">{fieldLabel[c] ?? c}</th>)}
                  <th className="hidden px-4 py-3 lg:table-cell">Tags</th>
                  <th className="w-24 px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}><td colSpan={10} className="px-4 py-3"><div className="h-12 animate-pulse rounded bg-zinc-100" /></td></tr>
                    ))
                  : shown.map((r) => (
                      <tr key={r.id} className="cursor-pointer hover:bg-zinc-50" onClick={() => setEditing(r)}>
                        <td className="px-4 py-2"><MediaThumb path={r.imageUrl} size={52} /></td>
                        <td className="px-4 py-2">
                          <div className="font-medium text-zinc-900">{r.title}</div>
                          {(r.title_Bangla || r.subtitle) && <div className="bangla-font text-xs text-zinc-500">{r.title_Bangla || r.subtitle}</div>}
                        </td>
                        {collection.listColumns.map((c) => (
                          <td key={c} className="hidden max-w-[14rem] truncate px-4 py-2 text-zinc-600 md:table-cell">{String(r[c] ?? "")}</td>
                        ))}
                        <td className="hidden px-4 py-2 lg:table-cell">
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {(r.tags ?? []).slice(0, 3).map((t: string) => (
                              <span key={t} className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700">{t}</span>
                            ))}
                            {(r.tags ?? []).length > 3 && <span className="text-xs text-zinc-400">+{r.tags.length - 3}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => setEditing(r)} className="rounded p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900" title="Edit"><FiEdit2 /></button>
                          <button onClick={() => setToDelete(r)} className="rounded p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete"><FiTrash2 /></button>
                        </td>
                      </tr>
                    ))}
                {!loading && rows.length > 0 && shown.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-10 text-center text-zinc-500">Nothing matches “{query}”.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2 text-sm text-zinc-600">
              <span>{page * PAGE + 1}–{Math.min(filtered.length, (page + 1) * PAGE)} of {filtered.length}</span>
              <div className="flex gap-1">
                <Button variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}><FiChevronLeft /></Button>
                <Button variant="ghost" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}><FiChevronRight /></Button>
              </div>
            </div>
          )}
        </div>
      )}

      {editing !== undefined && (
        <RecordForm collection={collection} initial={editing} onClose={() => setEditing(undefined)} onSaved={onSaved} />
      )}
      {importing && (
        <ImportDialog collection={collection} onClose={() => setImporting(false)} onDone={() => { setImporting(false); load(); }} />
      )}
      {toDelete && (
        <ConfirmDialog
          title={`Delete this ${collection.singular}?`}
          message={<>“<strong>{toDelete.title}</strong>” will be removed from the website. Its file stays in the media library.</>}
          onConfirm={doDelete}
          onClose={() => setToDelete(null)}
          busy={deleting}
        />
      )}
    </div>
  );
}
