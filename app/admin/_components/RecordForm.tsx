"use client";

import { useRef, useState, KeyboardEvent } from "react";
import { FiUploadCloud, FiFolder, FiX } from "react-icons/fi";
import { Collection, Field, allFields } from "@/lib/collections";
import { mediaKind } from "@/lib/media";
import { useAdmin } from "./AdminContext";
import { Button, Drawer, Modal } from "./Dialogs";
import { MediaThumb } from "./MediaThumb";
import { MediaBrowser } from "./MediaBrowser";
import { uploadFile, formatBytes } from "./upload";

type Values = Record<string, any>;

export function emptyValues(c: Collection): Values {
  const v: Values = {};
  for (const f of allFields(c)) v[f.name] = f.type === "tags" ? [] : f.type === "checkbox" ? false : "";
  return v;
}

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200";

export function RecordForm({
  collection, initial, onClose, onSaved,
}: {
  collection: Collection;
  initial: Values | null; // null = new record
  onClose: () => void;
  onSaved: (record: Values) => void;
}) {
  const { toast } = useAdmin();
  const [values, setValues] = useState<Values>(() => ({ ...emptyValues(collection), ...(initial ?? {}) }));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (name: string, v: any) => setValues((s) => ({ ...s, [name]: v }));

  const save = async () => {
    if (!String(values.title ?? "").trim()) { setError("Title is required."); return; }
    setSaving(true);
    setError(null);
    const url = initial?.id ? `/api/admin/${collection.key}/${initial.id}` : `/api/admin/${collection.key}`;
    const res = await fetch(url, {
      method: initial?.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) { setError(json.error || "Could not save"); return; }
    toast(initial?.id ? "Changes saved" : `${capital(collection.singular)} added`);
    onSaved(json);
  };

  const renderField = (f: Field) =>
    f.type === "checkbox" ? (
      <label key={f.name} className="flex min-w-0 cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 sm:mt-5">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900"
          checked={!!values[f.name]}
          onChange={(e) => set(f.name, e.target.checked)}
        />
        <span>
          <span className="block text-sm font-medium text-zinc-800">{f.label}</span>
          {f.help && <span className="mt-0.5 block text-xs text-zinc-500">{f.help}</span>}
        </span>
      </label>
    ) : (
      <label key={f.name} className="block min-w-0">
        <span className="mb-1 block text-xs font-medium text-zinc-600">
          {f.label}{f.required && <span className="text-red-500"> *</span>}
        </span>
        <FieldInput field={f} value={values[f.name]} onChange={(v) => set(f.name, v)} collection={collection} onUploading={setUploading} />
        {f.help && <span className="mt-1 block text-xs text-zinc-500">{f.help}</span>}
      </label>
    );

  return (
    <Drawer
      title={initial?.id ? `Edit ${collection.singular}` : `New ${collection.singular}`}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          {error && <p className="mr-auto self-center text-sm text-red-600">{error}</p>}
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || uploading}>
            {saving ? "Saving…" : uploading ? "Wait for upload…" : initial?.id ? "Save changes" : "Create"}
          </Button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => { e.preventDefault(); save(); }}
      >
        {collection.rows.map((row, i) =>
          Array.isArray(row) ? (
            <div key={i} className={`grid gap-4 ${row.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
              {row.map(renderField)}
            </div>
          ) : (
            renderField(row)
          )
        )}
        <button type="submit" className="hidden" />
      </form>
    </Drawer>
  );
}

function capital(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

function FieldInput({
  field, value, onChange, collection, onUploading,
}: {
  field: Field; value: any; onChange: (v: any) => void; collection: Collection; onUploading: (b: boolean) => void;
}) {
  const bn = field.bangla ? "bangla-font" : "";
  switch (field.type) {
    case "textarea":
      return <textarea rows={4} className={`${inputCls} ${bn}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "longtext":
      return <textarea rows={14} className={`${inputCls} ${bn} leading-relaxed`} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "tags":
      return <TagsInput value={value ?? []} onChange={onChange} bangla={field.bangla} />;
    case "media":
      return <MediaInput value={value ?? ""} onChange={onChange} folder={collection.mediaFolder} onUploading={onUploading} />;
    case "select":
      return (
        <>
          <input list={`opts-${field.name}`} className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
          <datalist id={`opts-${field.name}`}>{field.options?.map((o) => <option key={o} value={o} />)}</datalist>
        </>
      );
    case "number":
      return (
        <input
          type="number" min={1} step={1} inputMode="numeric"
          placeholder={field.placeholder} className={inputCls}
          value={value ?? ""} onChange={(e) => onChange(e.target.value)}
        />
      );
    case "url":
      return <input type="url" placeholder="https://" className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
    default:
      return <input className={`${inputCls} ${bn}`} placeholder={field.placeholder} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
}

function TagsInput({ value, onChange, bangla }: { value: string[]; onChange: (v: string[]) => void; bangla?: boolean }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(",").map((t) => t.trim()).filter(Boolean);
    if (parts.length) onChange([...value, ...parts.filter((p) => !value.includes(p))]);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); }
    else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
  };
  return (
    <div className={`${inputCls} flex flex-wrap items-center gap-1.5 !py-1.5`}>
      {value.map((t) => (
        <span key={t} className={`inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs text-zinc-800 ${bangla ? "bangla-font" : ""}`}>
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} className="text-zinc-400 hover:text-zinc-700" aria-label={`Remove ${t}`}>
            <FiX size={12} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => draft && add(draft)}
        placeholder={value.length ? "" : "Type a tag, press Enter"}
        className={`min-w-[8rem] flex-1 border-0 p-0.5 text-sm focus:outline-none focus:ring-0 ${bangla ? "bangla-font" : ""}`}
      />
    </div>
  );
}

function MediaInput({
  value, onChange, folder, onUploading,
}: { value: string; onChange: (v: string) => void; folder: string; onUploading: (b: boolean) => void }) {
  const { uploadsEnabled, toast, mediaUrl } = useAdmin();
  const [progress, setProgress] = useState<number | null>(null);
  const [fileInfo, setFileInfo] = useState<string>("");
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setProgress(0);
    setFileInfo(`${file.name} · ${formatBytes(file.size)}`);
    onUploading(true);
    try {
      const path = await uploadFile(file, folder, setProgress);
      onChange(path);
      toast("File uploaded");
    } catch (e: any) {
      toast(`Upload failed: ${e.message}`, "error");
    } finally {
      setProgress(null);
      onUploading(false);
    }
  };

  const kind = mediaKind(value);

  return (
    <div
      onDragOver={(e) => { if (uploadsEnabled) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false);
        const f = e.dataTransfer.files[0];
        if (f && uploadsEnabled) upload(f);
      }}
      className={`rounded-lg border-2 border-dashed p-3 transition ${dragging ? "border-amber-400 bg-amber-50" : "border-zinc-200"}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="w-full sm:w-40 aspect-square">
          <MediaThumb path={value} size="fill" controls={kind === "video"} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {progress !== null ? (
            <div className="text-sm">
              <div className="flex justify-between text-zinc-600"><span className="truncate">{fileInfo}</span><span>{Math.round(progress * 100)}%</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded bg-zinc-100"><div className="h-full bg-amber-500 transition-all" style={{ width: `${progress * 100}%` }} /></div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {uploadsEnabled && (
                <Button variant="outline" onClick={() => ref.current?.click()}><FiUploadCloud /> Upload file</Button>
              )}
              {uploadsEnabled && (
                <Button variant="outline" onClick={() => setPicking(true)}><FiFolder /> Choose from library</Button>
              )}
              {value && <Button variant="ghost" onClick={() => onChange("")}><FiX /> Remove</Button>}
            </div>
          )}
          <input
            className={`${inputCls} font-mono text-xs`}
            value={value}
            onChange={(e) => onChange(e.target.value.trim())}
            placeholder={`${folder}/file-name.jpg`}
          />
          <p className="text-xs text-zinc-500">
            {uploadsEnabled
              ? "Drop an image, video (up to 1 GB) or PDF here, or pick one already uploaded."
              : "Uploads work on the live site only. You can still type a path that exists there."}
            {value && (
              <> · <a href={mediaUrl(value)} target="_blank" className="underline">open</a></>
            )}
          </p>
          <input
            ref={ref}
            type="file"
            accept="image/*,video/*,application/pdf"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
          />
        </div>
      </div>
      {picking && (
        <Modal title="Choose a file" onClose={() => setPicking(false)} wide>
          <MediaBrowser initialDir={folder} onPick={(p) => { onChange(p); setPicking(false); }} />
        </Modal>
      )}
    </div>
  );
}
