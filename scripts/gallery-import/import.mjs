#!/usr/bin/env node
// Adds the client's material (SQCF-ArtGallery/, listed in manifest.json) to the site through the admin API,
// the same way the admin panel does: log in, upload each picture in chunks, create the record.
//
//   node scripts/gallery-import/import.mjs              # live site, asks for the admin password
//   node scripts/gallery-import/import.mjs --dry-run    # only show what would be added
//   node scripts/gallery-import/import.mjs --site http://localhost:3000 --only posters
//
// Safe to run again: records that are already there (same picture number, or same title for writings)
// are skipped, so an interrupted run just continues. Password can also come from SQCF_ADMIN_PASSWORD.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GALLERY = path.resolve(HERE, "../../SQCF-ArtGallery");
const CHUNK = 8 * 1024 * 1024; // Caddy allows 32 MB per request

// Upload folder per admin collection (same as mediaFolder in app/lib/collections.ts).
const FOLDER = {
  drawings: "drawings", prints: "prints", layouts: "layouts", posters: "posters", logos: "logos",
  "master-heads": "master_heads", calligraphy: "calligraphies", portraits: "portraits",
  "crest-designs": "crest_designs", textiles: "textiles", photographs: "photographs",
  "tahera-arts": "tahera_arts", "writings-by-qc": "writings", "writings-on-qc": "writings",
};

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const SITE = (opt("--site") ?? "https://sqcf.dndlab.xyz").replace(/\/$/, "");
const ONLY = opt("--only");
const DRY = args.includes("--dry-run");

const manifest = JSON.parse(fs.readFileSync(path.join(HERE, "manifest.json"), "utf8"));
let cookie = "";

async function api(method, url, body, headers = {}) {
  const res = await fetch(SITE + url, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...headers },
    body,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${typeof data === "string" ? data.slice(0, 200) : data.error ?? JSON.stringify(data)}`);
  return { res, data };
}
const json = (method, url, obj) => api(method, url, JSON.stringify(obj), { "content-type": "application/json" });

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(s); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); });
  });
}

const nfc = (s) => String(s ?? "").normalize("NFC").trim().toLowerCase();
const picNumber = (p) => (String(p ?? "").match(/(\d{3,})(?:-\d+)?\.[a-z0-9]+$/i) ?? [])[1];
const stem = (p) => path.basename(String(p ?? "")).replace(/(-\d+)?\.[^.]+$/, "").toLowerCase();

/** Is this manifest entry already on the site? */
function exists(entry, existing) {
  if (entry.file) {
    const n = picNumber(entry.uploadAs);
    return existing.some((r) => (n ? picNumber(r.imageUrl) === n : stem(r.imageUrl) === stem(entry.uploadAs)));
  }
  return existing.some((r) => nfc(r.title) === nfc(entry.record.title));
}

async function upload(file, folder, filename) {
  const buf = fs.readFileSync(path.join(GALLERY, file));
  const id = crypto.randomUUID();
  for (let off = 0; off < buf.length; off += CHUNK) {
    await api("POST", `/api/admin/media/upload?uploadId=${id}&offset=${off}`, buf.subarray(off, off + CHUNK),
      { "content-type": "application/octet-stream" });
  }
  const { data } = await json("POST", `/api/admin/media/upload?uploadId=${id}&complete=1`,
    { folder, filename, size: buf.length });
  return data.path;
}

async function main() {
  console.log(`Site: ${SITE}${DRY ? "  (dry run: nothing is changed)" : ""}`);
  const missing = manifest.entries.filter((e) => e.file && !fs.existsSync(path.join(GALLERY, e.file)));
  if (missing.length) {
    console.error(`${missing.length} pictures are not in ${GALLERY}, e.g. ${missing[0].file}`);
    process.exit(1);
  }

  const password = process.env.SQCF_ADMIN_PASSWORD || (await askHidden("Admin password: "));
  const { res } = await json("POST", "/api/admin/login", { password });
  cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];

  const entries = manifest.entries.filter((e) => !ONLY || e.collection === ONLY);
  const collections = [...new Set(entries.map((e) => e.collection))];
  let added = 0, skipped = 0, failed = 0;

  for (const c of collections) {
    const { data: existing } = await api("GET", `/api/admin/${c}`);
    const todo = entries.filter((e) => e.collection === c);
    console.log(`\n${c}: ${todo.length} in the list, ${existing.length} on the site`);
    for (const e of todo) {
      const label = `${e.record.title}`.replace(/\s+/g, " ").slice(0, 60);
      if (exists(e, existing)) { skipped++; continue; }
      if (DRY) { console.log(`  + ${label}${e.file ? `  [${e.file}]` : ""}`); added++; continue; }
      try {
        const record = { ...e.record };
        if (e.file) record.imageUrl = await upload(e.file, FOLDER[c], e.uploadAs);
        const { data } = await json("POST", `/api/admin/${c}`, record);
        existing.push(data);
        added++;
        console.log(`  + ${label}${record.imageUrl ? `  -> ${record.imageUrl}` : ""}`);
      } catch (err) {
        failed++;
        console.log(`  ! ${label}: ${err.message}`);
      }
    }
  }

  // Corrections to records that are already on the site.
  for (const fx of manifest.fixes ?? []) {
    if (ONLY && fx.collection !== ONLY) continue;
    const { data: list } = await api("GET", `/api/admin/${fx.collection}`);
    const hit = list.find((r) => Object.entries(fx.match).every(([k, v]) => nfc(r[k]) === nfc(v)));
    if (!hit) continue; // already fixed (or edited by hand)
    console.log(`\nfix ${fx.collection} "${hit.title}": ${JSON.stringify(fx.set)}  (${fx.why})`);
    if (!DRY) await json("PUT", `/api/admin/${fx.collection}/${hit.id}`, { ...hit, ...fx.set });
  }

  console.log(`\n${DRY ? "Would add" : "Added"} ${added}, already there ${skipped}${failed ? `, FAILED ${failed} (run again to retry)` : ""}.`);
  if (failed) process.exit(1);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
