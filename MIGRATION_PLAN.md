# SQCF: self-hosted media, synced database and the new admin panel

> **Claude / new session: read this whole file first.** It records what we are changing, why, what is
> already done and the exact next step. Keep it up to date: tick boxes, update **Current status** and
> add to the **Log** when something is finished. The user works on both a PC and a laptop with the same
> repo, and prefers **one server command at a time**, waiting for their output before the next.

---

## Current status (updated 2026-12-06)

**Committed and pushed to `master` by the user** (commits `9152ac7`, `20a0a8a`). Deploy runbook steps 1–2 done
(backup `~/sqcf-backup-before-media-2026-12-05.sql`, 346K; `/srv/sqcf-media` created, owned by dndlabadmin, 755).
The live site is still unchanged and still uses S3.

Steps 2b and 3 done: `ADMIN_PASSWORD` is in the server `.env`, and the S3 download finished: **85 downloaded, 2 failed**
(the 2 book covers already broken on the live site; listed in `/srv/sqcf-media/.s3-missing.txt`), 325M in `/srv/sqcf-media`.
Local, unpushed change: the download script now fails loudly if the DB query fails.

**Finding (step 4):** `sqcf.dndlab.xyz` pointed to **the lab's VPS 68.65.121.90** (nginx), which forwarded to the lab
server's app. **User decision: remove the VPS forwarding; serve straight from the lab server (103.221.253.25) via its Caddy**,
like the other dndlab.xyz sites. DNS is at Namecheap.

**Steps 4a–4c and 5 done:** Caddy now serves sqcf.dndlab.xyz directly (DNS A record → 103.221.253.25, cert issued). Checked from outside: site 200, `/media/paintings/IMG_3675.jpg` 200 image/jpeg 1.45 MB with range support, dot files 404. Live app still the old version (S3 links).

Hairpin check passed: the app container fetches its own `/media` URL (200, 1450298 bytes), so no `extra_hosts` workaround is needed.

**Step 7 done (switch-over is live):** rebuilt; `Batch 2 run: 1 migrations`, Next.js Ready. Verified from outside: all public APIs return `https://sqcf.dndlab.xyz/media/...` links (87, no S3 left); 85 of 87 load (the 2 missing book covers `book_covers/IMG_7953.jpg`, `book_covers/IMG_7964.jpg` are 404 as expected); image optimizer 200; `/admin` → login, `/dev/*` → `/admin`, admin API without login 401, old `/api/addPoster` 404. Visitors whose DNS still caches the old VPS address get 404 for direct `/media` links until their cache expires (Namecheap had the old record cached up to ~30 min).

**Backlog A (4 bugs) fixed and LIVE** (commit `2d8612c`, deployed 2026-12-05; backup
`~/sqcf-backup-before-featured-2026-12-05.sql`; `Batch 3 run: 1 migrations`). Verified live: landing has the same 7
paintings in order, home = COLLECTING SHAPLA, public lists sorted by date added, all pages 200.

**Client material folder imported into the code**: see section 9. New public categories (backlog B + Juvenile
Literature from C), Tahera Khanam page, and an import script with 127 new items. Committed and pushed (`26da238`);
server update and the import run not confirmed yet.

**Light/dark mode (2026-12-06, NOT committed/deployed yet)**: sun/moon button in the navbar; dark stays the default,
the visitor's choice is kept in localStorage (`sqcf-theme`). See section 7 (File map) for how it works. No migration.

**Next step:** (1) user commits + pushes; (2) server: `cd ~/app/sqcf-dndlab && git pull && docker compose -f
docker-compose.prod.yaml up -d --build` (no migration this time); (3) on the PC (has `SQCF-ArtGallery/`):
`node scripts/gallery-import/import.mjs --dry-run`, then without `--dry-run` (asks for the admin password; uploads
~128 MB). Still open: step 8 (browser test of the admin), step 4d (VPS forwarding) from ~2026-12-06, backlog F (backups).

---

## 1. Goals (from the user)

1. Download every picture from the old S3 bucket at full resolution. Nobody has access to the AWS account.
2. Store pictures **and videos** on our own server, in a folder outside the project, viewable from anywhere, like S3 or Cloudinary.
3. Keep PC, laptop and server in sync. The site runs in Docker on the server at https://sqcf.dndlab.xyz.
4. Upload pictures and videos **only** through the live admin panel.
5. One modern admin panel with full add, edit and delete for **every** category. It replaces the old `/dev/*` pages.

## 2. Decisions

| Topic | Decision |
|---|---|
| DB sync | **Pull a copy.** The server DB is the only source of truth; `npm run db:pull` copies it to a PC or laptop. |
| Largest upload | **1 GB** (videos) |
| Admin login | **One shared password** (`ADMIN_PASSWORD`), checked on the server |
| Media folder | **`/srv/sqcf-media`** on the server. Not inside `/home/dndlabadmin`: that folder is `drwxr-x---` and Caddy can't read it. |
| Serving media | **Host Caddy** serves `https://sqcf.dndlab.xyz/media/*` straight from disk (fast, supports video seeking) |
| Stored value | DB stores **relative paths** (`paintings/IMG_3675.jpg`); the app adds `MEDIA_BASE_URL` |
| Migrations | Keep **Knex** for migrations (already runs on container start) and Prisma for queries |

## 3. Facts found (2026-12-05)

- **Server:** Ubuntu with 17 TB disk (16 TB free). Several other projects run in Docker (jerimin, ganitbandhu, dndlab, lwm, un-workshop): **don't touch them**.
- **Caddy** runs on the host on ports 80/443 (`/etc/caddy/Caddyfile`, with many `.bak-*` copies). The `caddy` user is in groups `caddy` and `www-data`. `grep sqcf /etc/caddy/Caddyfile` found nothing because sqcf.dndlab.xyz pointed to the lab's VPS **68.65.121.90** (nginx), which forwarded to the lab server. Being replaced by a direct Caddy block (runbook step 4).
- Tailscale also serves tailnet ports 3000 and 3001. Leave them alone.
- **Server checkout:** `~/app/sqcf-dndlab`, a clean clone of `github.com/Data-and-Design-Lab/sqcf-dndlab` (branch `master`). Containers: `sqcf-dndlab-app-1` and `sqcf-dndlab-db-1` (postgres 16.2).
- **Live data:** arts 42 (paintings 15, drawings 12, sketches 15), book_covers 17, posters 12, illustrations_cards 10, writings_by_qc 8, writings_on_qc 7. Every other table is empty.
- **S3:** the bucket can't be listed, but files download by URL at full resolution. The DB links **87 files**: 85 download (about 323 MB) and 2 are missing in S3 (already broken on the live site): `book_covers/IMG_7953.jpg` and `book_covers/IMG_7964.jpg`.
- **The old admin was insecure:** the password was in the public JS bundle (`NEXT_PUBLIC_ACCESS_PASSWORD`) and the `/api/add*` endpoints had no auth. Both are removed now.
- `prisma/schema.prisma` had `ogranization` for calligraphies, but the DB column is `organization`. Fixed.
- An untracked `Art-20261205T070133Z-1-001.zip` appeared in the project folder (the user's download). It's ignored by git; it may contain originals, maybe the 2 missing covers.

## 4. What was built

### Architecture
```
Browser ──► sqcf.dndlab.xyz ──► Caddy (host)
                                  ├─ /media/*  → files in /srv/sqcf-media     (read-only, cached)
                                  └─ /*        → app container 127.0.0.1:3000 (Next.js)
                                                   ├─ /admin            admin panel (login required)
                                                   ├─ /api/admin/*      CRUD + uploads (login required)
                                                   │    uploads written to /media  ← mounted /srv/sqcf-media
                                                   └─ /api/get*         public read API (paths → full URLs)
                                               db container (PostgreSQL 16, volume pgdata) = source of truth
PC / laptop:  npm run db:pull  (ssh + pg_dump → local Postgres). Media always loads from the live URL.
```

### Progress
- [x] **Admin panel** `/admin`: login, dashboard with counts, sidebar with all 19 categories, searchable and sortable paginated table with thumbnails, add/edit slide-in form (English/Bangla side by side, tag chips, media field with drag-and-drop upload, progress bar and "choose from library"), delete with confirmation, CSV import with preview, duplicate skipping and a template download, and a media library (folders, upload, copy link, delete; files still in use can't be deleted).
- [x] **Server-side auth:** an HMAC-signed httpOnly cookie, valid 30 days. Changing `ADMIN_PASSWORD` logs everyone out.
- [x] **Generic CRUD API** driven by one config file, `app/lib/collections.ts`.
- [x] **Chunked uploads** (16 MB pieces, resumable, retries, up to 1 GB). Files are never overwritten (`-1`, `-2` suffixes), names are cleaned, paths can't escape the media folder, and only jpg/jpeg/png/webp/gif/avif/mp4/webm/mov/m4v/pdf are allowed.
- [x] Public read API (`/api/get*`) turns stored paths into full URLs, so **the public pages needed no changes**.
- [x] Migration `migrations/20261205120000_media_paths.ts`: S3 URLs become relative paths, and varchar(255) columns become text. **Tested on a copy of the live DB: 87 converted, 9 empty left alone, 0 wrong; rollback restores exactly.**
- [x] `scripts/media/download-from-s3.sh` (runs on the server; resumable)
- [x] `npm run db:pull` (`scripts/db-pull.mjs`)
- [x] `docker-compose.prod.yaml` mounts `/srv/sqcf-media` and adds `ADMIN_PASSWORD`, `MEDIA_DIR` and `MEDIA_BASE_URL`. `NEXT_PUBLIC_ACCESS_PASSWORD` is removed from the Dockerfile.
- [x] Old `/dev/*` pages, `/api/add*`, `useAuth.js` and `login.js` deleted. `/dev/*` now redirects to `/admin`.
- [x] `npx tsc --noEmit` is clean, `npm run build` passes, and lint shows only old warnings in the public pages.
- [x] Local API tests passed: auth, every list, create/update/delete, import twice (the second run skipped all), a 40 MB chunked upload (byte-identical), path traversal and blocked extensions, and delete-in-use refused.
- [ ] **Not tested yet:** the admin UI clicked through in a real browser; `db:pull` (needs an interactive ssh password); everything on the server.
- [x] Commit and push (the user pushed to `master`)
- [x] Deploy runbook step 1: live DB backed up (`~/sqcf-backup-before-media-2026-12-05.sql`, 346K)
- [x] Deploy runbook step 2: `/srv/sqcf-media` created
- [x] Deploy runbook step 2b: `ADMIN_PASSWORD` added to server `.env`
- [x] Deploy runbook step 3: S3 download, 85 ok, 2 missing, 325M
- [x] Deploy runbook steps 4–5: DNS moved off the VPS, Caddy serves the site and /media directly
- [x] Deploy runbook step 7: rebuilt and live on self-hosted media (85/87 pictures load; 2 were already missing)
- [ ] Deploy runbook step 8: browser test of /admin (login, edit, upload picture + video)
- [ ] Optional: remove the unused `NEXT_PUBLIC_ACCESS_PASSWORD` line from the server `.env`
- [ ] Step 4d: remove sqcf forwarding from the VPS 68.65.121.90 nginx (after ~1 day)
- [ ] Remove the S3 entry from `next.config.mjs` `remotePatterns` once the live DB has no S3 URLs
- [ ] Upload the 2 missing book covers if the originals turn up (maybe in the zip)
- [ ] Later, if wanted: show videos on the public pages. They can be uploaded and attached now, but the public pages only render images.

---

## 5. Deploy runbook (server, one command at a time)

Steps 1–5 don't change the live site. **Step 7 is the switch-over.** Only do it after step 5 shows the pictures being served.

**1. Back up the live DB** (on the server):
```bash
cd ~/app/sqcf-dndlab && docker compose -f docker-compose.prod.yaml exec -T db pg_dump -U sqcf -d sqcf --no-owner --no-privileges > ~/sqcf-backup-before-media-$(date +%F).sql && ls -lh ~/sqcf-backup-before-media-*.sql
```

**2. Create the media folder:**
```bash
sudo mkdir -p /srv/sqcf-media && sudo chown dndlabadmin:dndlabadmin /srv/sqcf-media && sudo chmod 755 /srv/sqcf-media
```

**2b. Add `ADMIN_PASSWORD` to the server `.env` first.** `docker-compose.prod.yaml` now requires it, so every `docker compose` command (including the download script's DB query) fails without it. Adding it doesn't affect the running app until step 7. *(Learned the hard way: the first step-3 run found 0 files because of this.)*

**3. Get the new code and download everything from S3.** `git pull` alone doesn't change the running site; only a rebuild does.
```bash
cd ~/app/sqcf-dndlab && git pull && bash scripts/media/download-from-s3.sh /srv/sqcf-media
```
Expect `Downloaded: 85 … Failed: 2` and about 323 MB.

**4. Serve sqcf.dndlab.xyz straight from the lab server** (decided 2026-12-05: no more forwarding through the VPS 68.65.121.90).

4a. Back up the Caddyfile, append the sqcf block, validate (the running Caddy is not touched yet):
```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-sqcf-$(date +%F) && sudo tee -a /etc/caddy/Caddyfile > /dev/null <<'CADDY'

# SQCF archive (Docker app on 127.0.0.1:3000). Repo: ~/app/sqcf-dndlab. Media: /srv/sqcf-media
sqcf.dndlab.xyz {
	request_body {
		max_size 32MB
	}
	handle_path /media/* {
		@hidden path /.* */.*
		respond @hidden 404
		root * /srv/sqcf-media
		header Cache-Control "public, max-age=2592000"
		header X-Content-Type-Options nosniff
		file_server
	}
	handle {
		reverse_proxy 127.0.0.1:3000
	}
}
CADDY
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
```
4b. In Namecheap → dndlab.xyz → Advanced DNS: change the `sqcf` record to an **A record → 103.221.253.25** (if it is a CNAME, delete it and add the A record).

4c. Wait until Namecheap's nameserver gives the new address, then reload Caddy (it gets the HTTPS certificate straight away):
```bash
until [ "$(dig +short sqcf.dndlab.xyz @dns1.registrar-servers.com)" = "103.221.253.25" ]; do echo waiting; sleep 10; done; sudo systemctl reload caddy && echo reloaded
```
4d. Later (after a day, once everyone's DNS has updated): remove the sqcf forwarding from the VPS nginx, and check
whether `tailscale serve` on port 3000 was only for that forwarding (if so, remove it too).

**5. Check that media is served** (from anywhere):
```bash
curl -sI https://sqcf.dndlab.xyz/media/paintings/IMG_3675.jpg | head -3
```
Expect `HTTP/2 200` and `content-type: image/jpeg`.

**6. Server `.env`:** in `~/app/sqcf-dndlab/.env`, remove `NEXT_PUBLIC_ACCESS_PASSWORD` and add the following (pick a strong password):
```
ADMIN_PASSWORD=<strong shared password>
MEDIA_HOST_DIR=/srv/sqcf-media
MEDIA_BASE_URL=https://sqcf.dndlab.xyz/media
```

**7. Rebuild and start.** The migration runs automatically on start.
```bash
cd ~/app/sqcf-dndlab && docker compose -f docker-compose.prod.yaml up -d --build && docker compose -f docker-compose.prod.yaml logs app --tail 30
```
Expect `Batch 2 run: 1 migrations`, then Next.js `Ready`.

**8. Check:** the public pages show pictures, and https://sqcf.dndlab.xyz/admin logs in. Edit a record, upload a small picture and then a video, and check that `/srv/sqcf-media` holds them.

**9. If something is wrong, roll back:**
`docker compose -f docker-compose.prod.yaml exec app npm run db:migrate:undo` puts the S3 links back. Then `git checkout <previous commit>` and rebuild. The backup from step 1 is the last resort.

**Possible issue:** the app container fetches `https://sqcf.dndlab.xyz/media/...` to make resized images. If public pictures fail but `/media` URLs open fine in a browser, the container can't reach the public domain from inside the server (a hairpin problem). Fix it by adding `extra_hosts: ["sqcf.dndlab.xyz:host-gateway"]` to the app service, or ask Claude.

---

## 6. Daily workflow (after deploy)

- **Content (text, pictures, videos):** only at https://sqcf.dndlab.xyz/admin.
- **Code:** edit on the PC or laptop, `git push`, then right after logging in to the server run this update command
  (works from any folder; pulls, rebuilds, applies new migrations on start, then shows the last log lines):
  ```bash
  cd ~/app/sqcf-dndlab && git pull && docker compose -f docker-compose.prod.yaml up -d --build && sleep 20 && docker compose -f docker-compose.prod.yaml logs app --tail 15
  ```
  A new migration shows as `Batch N run: 1 migrations`; then Next.js `Ready`. Back up the DB first when the update includes a migration.
- **Fresh data locally:** `npm run db:pull`. This overwrites the local DB, which is fine because the server is the truth.
- **DB structure changes:** add a Knex migration in `migrations/` (`npm run db:migrate:make name`), run `npm run db:migrate` locally, and update `prisma/schema.prisma` to match. The server applies it on the next rebuild.
- **A new category or field:** add the column (migration and Prisma), then add it in `app/lib/collections.ts`. The admin forms, table, CSV import and API pick it up automatically.

### Setting up a new machine (e.g. the laptop)
1. Install Node 20+, PostgreSQL (remember the `postgres` password) and Git. OpenSSH comes with Windows.
2. `git clone` the repo and `npm install`.
3. Create the database: `psql -U postgres -c "CREATE DATABASE sqcf;"` (on Windows: `& "C:\Program Files\PostgreSQL\<ver>\bin\psql.exe" ...`).
4. Copy `.env.example` to **both** `.env.development` and `.env`, and fill in `DATABASE_URL` (local password) and `PROD_SSH` (`dndlabadmin@<server address>`). Don't paste `DATABASE_URL="` twice; that broke things once.
5. `npm run db:pull`, then `npm run dev`, then open http://localhost:3000 and http://localhost:3000/admin (local password from `ADMIN_PASSWORD`).

---

## 7. File map

| Path | What |
|---|---|
| `app/lib/collections.ts` | **The one config**: every category, its fields, form layout, CSV headers and media folder |
| `app/lib/media.ts` | `mediaUrl()`, `withMediaUrls()`, allowed types, 1 GB limit |
| `app/lib/mediaStore.ts` | Server disk access: safe paths, listing, chunked upload, delete |
| `app/lib/auth.ts` | Password check and signed session cookie |
| `app/api/admin/**` | `login`, `[collection]` (GET list, POST), `[collection]/[id]` (GET/PUT/DELETE), `[collection]/import`, `media` (GET list, DELETE), `media/upload` |
| `app/admin/login/` | Login page |
| `app/admin/(panel)/` | Protected pages: dashboard, `[collection]`, `media` |
| `app/admin/_components/` | Shell/sidebar, table, form, media browser, import dialog, dialogs, upload client |
| `app/api/get*/route.js` | Public read API (unchanged apart from `withMediaUrls`) |
| `migrations/20261205120000_media_paths.ts` | S3 URLs become paths, varchar becomes text |
| `scripts/media/download-from-s3.sh` | Server: copy all linked S3 files into `/srv/sqcf-media` |
| `scripts/db-pull.mjs` | `npm run db:pull` |
| `docker-compose.prod.yaml`, `.env.example.prod` | Production config (media mount, admin password) |
| `.env.example` | Laptop/PC config template |
| `app/lib/gallery.ts` | Contents-page categories shown with the generic grid (Prints, Logos, Portraits, Tahera ...) |
| `app/api/getGallery/[collection]/route.ts` | Public read API for those categories (allow-list of admin collection keys) |
| `scripts/gallery-import/` | `build-manifest.py` (client sheets/Word files -> `manifest.json`), `import.mjs` (adds them via the admin API) |
| `tailwind.config.ts`, `app/globals.css` | Theme: the colour names used by the public pages (`black`, `white`, `zinc-200..900`, `gray-300/800`, `amber-200`) read CSS variables that `html.light` sets; unset = original dark colours. `theme-fixed` (landing page, admin) resets them. Colours that must never change (text on pictures) use arbitrary values like `text-[#fff]` |
| `app/components/ThemeToggle.js`, `app/layout.tsx` | Toggle button (navbar) and the inline script that applies the saved theme before paint |


## 8. Backlog: missing / half-done features (audit 2026-12-05)

Found by reading the public pages against the admin. Nothing here is started yet; the user decides the order.

**A. Bugs on the live site: FIXED and deployed 2026-12-05 (commit `2d8612c`)**
1. Pagination: one `categoryItemCount()` + `totalPages` in `app/main/contents/page.tsx` drive the page count and
   next/previous for every category (Drawings/Sketches page 2, Writings on QC, Poems, Prose).
2. Public order: every `getAll*` sorts by `PUBLIC_ORDER` (`app/lib/order.ts`: createdAt asc, then id), the order
   records were added in. Edits no longer move records.
3. Landing/home page: new columns `arts.landingOrder` (int, null = not shown) and `arts.featuredHome` (bool), migration
   `20261205130000_featured_art.ts` sets them to what the code used to hard-code. Admin fields "Landing page position"
   and "Show on home page" (new field types `number` and `checkbox` in `collections.ts`/`RecordForm.tsx`). Both pages
   read `/api/getFeaturedArt` (falls back to the first paintings when nothing is chosen). Also: an out-of-range
   `?currentArtIndex` no longer crashes the landing page, a failed image preload no longer shows the error screen, and
   the home page shows its error screen instead of staying black.
4. Search now includes Writings by QC (grouped as Poems/Prose), writing results link to their real detail pages (was
   `/category/writing/<id>`, a 404), and picture results show the Bangla title instead of repeating the English one.
Tested on a throwaway DB copy: migration up/down, rename/move/remove/home-tick via the admin API, fallback, public order
stable across edits; `tsc` clean, build passes. The PC's local DB has both new migrations applied.

**B. DONE in code 2026-12-05 (not deployed; see section 9).** Was: in the admin but not on the public site (11 of 19 categories; all 0 records)
Prints, Layouts (menu items greyed out), Logos, Portraits, Textiles & Garments, Calligraphy & Typography, Master Heads &
Page Makeup, Record Sleeves & Crest Design (greyed out), Photographs (no menu item), Tahera Khanam painting + writing
(greyed out). Needs: one generic public API driven by `app/lib/collections.ts`, and the 1,400-line contents page made
config-driven so every category shows up automatically.

**C. Juvenile Literature DONE in code 2026-12-05 (12 rhymes in the import). Story/Letters: no material yet.** Was: Juvenile Literature, Story, Letters are greyed out in the menu; the admin category list
only offers Poems/Prose. Needs: add the options + filters (small), plus content.

**D. Videos/PDFs** can be uploaded and attached in the admin, but public pages only render images. Needs: video player
in cards and the lightbox, PDF link; decide which categories (or a new "Videos" category) hold videos.

**E. Placeholder pages** Tahera Khanam's page DONE in code 2026-12-05 (bio from the client's docx). The other 4 people pages under `/main/about/*` say "Under Development"; navbar "Catalog" and
"Biography" go nowhere. Needs content from the user (bios, photos, what Catalog/Biography should be).

**F. Operations**
- No automatic backups. The DB and `/srv/sqcf-media` exist only on the lab server. Needs a nightly `pg_dump` + media
  copy to another disk/machine, with a retention policy.
- Rollout leftovers: step 8 (browser test of the admin), step 4d (VPS forwarding, ~2026-12-06), the 2 missing book
  covers, remove S3 from `remotePatterns`, push local changes, `npm run db:pull` on PC + laptop (local DBs are
  pre-migration), remove `NEXT_PUBLIC_ACCESS_PASSWORD` from the server `.env`.

**G. Polish (optional)** Site metadata is just "SQCF" (no description or share images); the landing page reloads the
whole page on every next/back; leftover `console.log`s.

## 9. Client material folder `SQCF-ArtGallery/` (2026-12-05)

387 MB folder from the client (pictures, `QC *.xlsx` sheets, Word files). **Not in git** (`.gitignore`); it is on the
PC only. The "Database Design/*.xlsx" sheets are what the live DB was built from; the newer top-level `QC ART.xlsx`,
`QC Graphic Design.xlsx`, `QC Other categories.xlsx` and the Word files hold much more.

**Code (done, tested, not deployed):**
- Contents page: Print, Layout of Painting, Logos, Portrait, Textiles & Garments, Calligraphy & Typography, Master Heads,
  Record Sleeves & Crest Design, Juvenile Literature, Tahera Khanam > Painting enabled; new top-level "Photographs".
  One generic grid (`app/lib/gallery.ts`), counts in the header, search includes them, `?category=<name>` opens a
  category. Master heads are shown whole (wide banners). Menu buttons no longer wrap.
- Paintings: the critic's text + source (already in the DB, `description`/`publication`) now shows in the lightbox.
- Writing page: Poems/Juvenile Literature get the two-column verse layout (it checked `'Poem'`, the DB says `Poems`);
  empty date/tags lines hidden; "Go Back" returns to the same category.
- Admin: writings category list has "Juvenile Literature".
- `/main/about/tahera`: biography (Bangla, from `About the Foundation/Tahera-Khanam text.docx`) + photo + link to her paintings.

**Content (`scripts/gallery-import/manifest.json`, 150 entries, 127 new; the rest are already live and skipped):**
14 drawings, 1 print, 2 layouts, 56 posters, 5 logos, 7 master heads, 1 calligraphy, 6 portraits, 5 record sleeves,
5 textiles, 1 photograph, 5 Tahera paintings, 7 poems + 12 juvenile rhymes (from `Poems.docx`, `Chhora.docx`;
untitled ones use their first line as title). Plus one fix: "আঁকার বন্ধু, লেখার বন্ধু" date 1/12/2027 -> 1/12/2017.
Tested end to end on a DB copy: 127 added, rerun adds 0, all pages 200, screenshots checked.

**Matching notes / judgement calls (editable in the admin):** sheet file names (`PS_IMG_4704`) are matched to folder
files by number; portraits by name (sheet P-numbers differ from the files); 3 master heads matched by looking at the
pictures, 4 more master-head pictures have no row (Jugantor, Bhorer Kagoj, Uttaradhikar, Ajker Kagoj; title = the
paper's name in the picture). Tahera's English titles/media are plain translations of the Bangla sheet. Layouts have no
title in the sheet ("Untitled"). Logo/master-head titles are "English (Bangla)" (those tables have no Bangla title column).
The textile sheet's shop links and quotes have no column in the `textiles` table and were left out.

**Left out (no picture or no row):** 26 drawing pictures without a sheet row (listed by `build-manifest.py`), 17 poster
rows and a few others without a picture, photograph CP2 (no row). `About the Foundation/SQCF Trustee board.docx`
contains an unrelated job cover letter, not trustee info. `SQCF Wordpress Site/*.zip` is only the WordPress backup
plugin's code (no site content). `Selective Painting text for Website.pdf` = the 7 painting texts already in the DB.
The poem "ঘরে ফেরার দিন মনে" has `** সেন্টারে` in the source (unreadable word), kept as is.

## 10. Log
- **2026-12-05** Investigated the S3 bucket, server and Caddy; agreed the plan; built the admin panel, media storage, migration and sync script; tested locally. While testing on a copy of the DB, found and fixed a migration bug: an untyped parameter made Postgres use regex `substring` and blank the links. Not committed yet.
- **2026-12-05** Runbook step 1 done on the server: DB backup `~/sqcf-backup-before-media-2026-12-05.sql` (346K).
- **2026-12-05** Code pushed to `master`. Runbook step 2 done: `/srv/sqcf-media` created.
- **2026-12-05** `git pull` done on the server. First S3 download found 0 files because `ADMIN_PASSWORD` was missing from the server `.env` (compose refuses to run). Added step 2b; made the script fail loudly when the DB query fails.
- **2026-12-05** Step 2b + 3 done: server `.env` has `ADMIN_PASSWORD`; S3 download 85 ok / 2 missing (325M).
- **2026-12-05** Step 4: no sqcf block in Caddy; found sqcf.dndlab.xyz resolves to 68.65.121.90 (nginx), which proxies to the lab app. Waiting for the user's choice (DNS move vs nginx change).
- **2026-12-05** User decided: drop the VPS 68.65.121.90 forwarding; point sqcf.dndlab.xyz DNS at the lab server and add a Caddy block. Runbook step 4 rewritten (4a–4d).
- **2026-12-05** Step 4a done: sqcf block appended to the Caddyfile and validated (not reloaded yet).
- **2026-12-05** Steps 4b, 4c, 5 done: DNS moved to the lab server, Caddy reloaded, site and /media verified from outside.
- **2026-12-05** Hairpin check passed (container gets 200 from its own /media URL).
- **2026-12-05** Step 7 done: rebuilt, migration ran, live site now uses /srv/sqcf-media. 85/87 pictures load (2 already missing). Admin protected; old endpoints gone.
- **2026-12-05** Audited missing/half-done features; listed them in section 8 (Backlog).
- **2026-12-05** Fixed backlog A (pagination, public order, admin-controlled landing/home artworks, search). Tested locally on a DB copy; not deployed.
- **2026-12-05** Backlog A deployed (`Batch 3 run: 1 migrations`) and verified on the live site.
- **2026-12-05** Went through `SQCF-ArtGallery/`: enabled the 11 empty public categories + Juvenile Literature, Tahera Khanam page, painting texts in the lightbox, verse layout fix; import script for 127 new items. Tested on a DB copy; not committed or deployed (section 9).
- **2026-12-06** Added light mode next to the existing dark look (navbar toggle, dark default, saved per browser). Landing showcase and admin unchanged. Screenshots checked in both modes (home, contents, about, Tahera, writing pages, phone width, landing, admin login); tsc, lint, build OK. Not committed.
