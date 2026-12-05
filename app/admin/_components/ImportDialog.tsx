"use client";

import { useState } from "react";
import Papa from "papaparse";
import { FiDownload, FiUploadCloud } from "react-icons/fi";
import { Collection, allFields, csvRowToRecord, csvTemplateHeaders } from "@/lib/collections";
import { useAdmin } from "./AdminContext";
import { Button, Modal } from "./Dialogs";

export function ImportDialog({
  collection, onClose, onDone,
}: { collection: Collection; onClose: () => void; onDone: () => void }) {
  const { toast } = useAdmin();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = allFields(collection);
  const previewFields = fields.filter((f) => f.type !== "longtext").slice(0, 6);

  const read = (file: File) => {
    setFileName(file.name);
    setError(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        const mapped = res.data.map((r) => csvRowToRecord(collection, r));
        setRows(mapped);
        if (!mapped.length) setError("No rows found in this file.");
      },
      error: (e) => setError(e.message),
    });
  };

  const missingTitle = rows.filter((r) => !r.title).length;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/admin/${collection.key}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(json.error || "Import failed"); return; }
    toast(`Imported ${json.created} ${json.created === 1 ? "row" : "rows"}${json.skipped ? `, skipped ${json.skipped} already in the database` : ""}`);
    onDone();
  };

  const downloadTemplate = () => {
    const csv = Papa.unparse({ fields: csvTemplateHeaders(collection), data: [] });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${collection.key}-template.csv`;
    a.click();
  };

  return (
    <Modal
      title={`Import ${collection.label} from CSV`}
      onClose={onClose}
      wide
      busy={busy}
      footer={
        <>
          {error && <p className="mr-auto self-center text-sm text-red-600">{error}</p>}
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !rows.length || missingTitle > 0}>
            {busy ? "Importing…" : `Import ${rows.length || ""} ${rows.length === 1 ? "row" : "rows"}`}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <ol className="list-decimal space-y-1 pl-5 text-zinc-600">
          <li>Upload the image/video files first (Media library → folder <code className="rounded bg-zinc-100 px-1">{collection.mediaFolder}</code>).</li>
          <li>In the CSV, put each file&apos;s name in the <em>Image File Name</em> column (e.g. <code className="rounded bg-zinc-100 px-1">IMG_3675.jpg</code>).</li>
          <li>Rows that already exist (same title and image) are skipped, so re-importing a file is safe.</li>
        </ol>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-700">
            <FiUploadCloud /> {fileName ? "Choose another file" : "Choose CSV file"}
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
          </label>
          <Button variant="outline" onClick={downloadTemplate}><FiDownload /> Download template</Button>
          {fileName && <span className="self-center text-zinc-500">{fileName}</span>}
        </div>

        {rows.length > 0 && (
          <>
            {missingTitle > 0 && (
              <p className="rounded-lg bg-red-50 p-3 text-red-700">
                {missingTitle} row(s) have no title. Check that the CSV has a <em>Title</em> column.
              </p>
            )}
            <div className="overflow-x-auto rounded-lg ring-1 ring-zinc-200">
              <table className="min-w-full text-xs">
                <thead className="bg-zinc-50 text-left text-zinc-600">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    {previewFields.map((f) => <th key={f.name} className="whitespace-nowrap px-3 py-2">{f.label}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className={!r.title ? "bg-red-50" : ""}>
                      <td className="px-3 py-1.5 text-zinc-400">{i + 1}</td>
                      {previewFields.map((f) => (
                        <td key={f.name} className="max-w-[16rem] truncate px-3 py-1.5">
                          {Array.isArray(r[f.name]) ? r[f.name].join(", ") : typeof r[f.name] === "boolean" ? (r[f.name] ? "yes" : "") : r[f.name]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && <p className="text-zinc-500">Showing the first 50 of {rows.length} rows.</p>}
          </>
        )}
      </div>
    </Modal>
  );
}
