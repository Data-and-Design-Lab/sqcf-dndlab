# SQCF: self-hosted media, synced database and the new admin panel

> **Claude / new session: read this whole file first.** It records what we are changing, why, what is
> already done and the exact next step. Keep it up to date: tick boxes, update **Current status** and
> add to the **Log** when something is finished. The user works on both a PC and a laptop with the same
> repo, and prefers **one server command at a time**, waiting for their output before the next.

---

## Current status (updated 2026-12-05)

**The code is finished and tested locally, but NOT committed, pushed or deployed.** The live site is unchanged and still uses S3.

**Deploy runbook step 1 is done** (backup: `~/sqcf-backup-before-media-2026-12-05.sql`, 346K, on the server).

**Next step:** runbook step 2 (create `/srv/sqcf-media`). Step 3 (the S3 download) needs the code pushed first,
so the user still has to say whether to commit and push to `master` (Claude only commits when asked).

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
- **Caddy** runs on the host on ports 80/443 (`/etc/caddy/Caddyfile`, with many `.bak-*` copies). The `caddy` user is in groups `caddy` and `www-data`. **`grep sqcf /etc/caddy/Caddyfile` found nothing**, so how sqcf.dndlab.xyz reaches `127.0.0.1:3000` is still **unknown** (an import? a wildcard? another proxy?). Find out in runbook step 4.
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
- [ ] Commit and push *(waiting for the user)*
- [x] Deploy runbook step 1: live DB backed up (`~/sqcf-backup-before-media-2026-12-05.sql`, 346K)
- [ ] Deploy runbook steps 2–9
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

**3. Get the new code and download everything from S3.** `git pull` alone doesn't change the running site; only a rebuild does.
```bash
cd ~/app/sqcf-dndlab && git pull && bash scripts/media/download-from-s3.sh /srv/sqcf-media
```
Expect `Downloaded: 85 … Failed: 2` and about 323 MB.

**4. Find how Caddy routes sqcf.dndlab.xyz:**
```bash
sudo grep -rn "dndlab.xyz\|3000\|import" /etc/caddy/Caddyfile
```
Then back up the Caddyfile (`sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-sqcf-media`) and put this **inside** the sqcf site block, before its `reverse_proxy`. If there's no block, create one:
```caddy
sqcf.dndlab.xyz {
	handle_path /media/* {
		@hidden path /.* */.*
		respond @hidden 404
		root * /srv/sqcf-media
		header Cache-Control "public, max-age=2592000"
		header X-Content-Type-Options nosniff
		file_server
	}
	reverse_proxy 127.0.0.1:3000
}
```
Check and reload: `sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && sudo systemctl reload caddy`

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
- **Code:** edit on the PC or laptop, `git push`, then on the server run `cd ~/app/sqcf-dndlab && git pull && docker compose -f docker-compose.prod.yaml up -d --build`.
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

## 8. Log
- **2026-12-05** Investigated the S3 bucket, server and Caddy; agreed the plan; built the admin panel, media storage, migration and sync script; tested locally. While testing on a copy of the DB, found and fixed a migration bug: an untyped parameter made Postgres use regex `substring` and blank the links. Not committed yet.
- **2026-12-05** Runbook step 1 done on the server: DB backup `~/sqcf-backup-before-media-2026-12-05.sql` (346K).
