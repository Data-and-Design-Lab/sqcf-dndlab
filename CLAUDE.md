# CLAUDE.md

**Before doing anything, read [MIGRATION_PLAN.md](MIGRATION_PLAN.md).** It records the ongoing move from S3 to
self-hosted media, the new `/admin` panel, how the database is synced and the exact next deployment step.
Update its "Current status", checkboxes and "Log" whenever you finish something.

## Project in one paragraph
Next.js 14 (App Router) archive site for the Shilpi Qayyum Chowdhury Foundation, live at https://sqcf.dndlab.xyz.
PostgreSQL is accessed with Prisma (queries) and Knex (migrations in `migrations/`, applied on container start).
Production runs with `docker-compose.prod.yaml` on the lab server behind host Caddy. Pictures and videos live in
`/srv/sqcf-media` on the server and are served at `/media/*`; the DB stores relative paths.

## Working with the user
- They work on both a PC and a laptop with this repo. They want **one server command at a time** and wait for
  the output before the next.
- Only commit or push when asked.
- Content is added only through the live admin; local databases are disposable copies (`npm run db:pull`).
- Never print secrets from `.env*` files (mask passwords in output).

## Commands
- `npm run dev`: local site on :3000 (admin at /admin)
- `npm run db:pull`: replace the local DB with a copy of the live one (ssh)
- `npm run db:migrate`: apply Knex migrations to the DB in `.env.development`
- `npm run build`, `npx tsc --noEmit`, `npm run lint`
