#!/usr/bin/env node
// npm run db:pull
// Replace THIS computer's local database with a fresh copy of the live (server) database.
//
// Needs, in .env.development:
//   DATABASE_URL="postgresql://postgres:<password>@localhost:5432/sqcf?schema=public"   (local DB)
//   PROD_SSH="dndlabadmin@<server address>"                                             (how you ssh in)
// and on this computer: OpenSSH (built into Windows 10/11) and PostgreSQL's psql.
//
// The server is never changed: it only runs pg_dump. A copy of each dump is kept in backups/.

import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: ".env.development" });
dotenv.config(); // fall back to .env

const fail = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1); };

const sshTarget = process.env.PROD_SSH;
const dbUrl = process.env.DATABASE_URL;
const remoteDir = process.env.PROD_APP_DIR || "~/app/sqcf-dndlab";
if (!sshTarget) fail('PROD_SSH is not set. Add  PROD_SSH="dndlabadmin@<server address>"  to .env.development');
if (!dbUrl) fail("DATABASE_URL is not set in .env.development");

const local = new URL(dbUrl);
if (!["localhost", "127.0.0.1", "::1"].includes(local.hostname)) {
  fail(`DATABASE_URL points at ${local.hostname}, not this computer. Refusing to overwrite it.`);
}
local.search = ""; // psql does not understand Prisma's ?schema=public
const psqlUrl = local.toString();

function findPsql() {
  if (spawnSync("psql", ["--version"]).status === 0) return "psql";
  const root = "C:\\Program Files\\PostgreSQL";
  if (existsSync(root)) {
    const versions = readdirSync(root).filter((v) => /^\d+$/.test(v)).sort((a, b) => b - a);
    for (const v of versions) {
      const p = path.join(root, v, "bin", "psql.exe");
      if (existsSync(p)) return p;
    }
  }
  fail("psql not found. Install PostgreSQL or add its bin folder to PATH.");
}
const psql = findPsql();

mkdirSync("backups", { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 16);
const file = path.join("backups", `prod-${stamp}.sql`);

console.log(`→ Downloading the live database from ${sshTarget} (you may be asked for the server password)…`);
const remoteCmd =
  `cd ${remoteDir} && docker compose -f docker-compose.prod.yaml exec -T db ` +
  `pg_dump -U sqcf -d sqcf --no-owner --no-privileges`;
await new Promise((resolve) => {
  const out = createWriteStream(file);
  const ssh = spawn("ssh", [sshTarget, remoteCmd], { stdio: ["inherit", "pipe", "inherit"] });
  ssh.stdout.pipe(out);
  ssh.on("close", (code) => {
    out.close();
    if (code !== 0) fail(`ssh/pg_dump failed (exit ${code}). Nothing was changed locally.`);
    resolve();
  });
});
if (statSync(file).size < 1000) fail(`The dump looks empty (${file}). Nothing was changed locally.`);
console.log(`  saved ${file} (${(statSync(file).size / 1024).toFixed(0)} KB)`);

console.log("→ Replacing the local database…");
const run = (args) => spawnSync(psql, [psqlUrl, "-v", "ON_ERROR_STOP=1", "-q", ...args], { stdio: "inherit" });
if (run(["-c", "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"]).status !== 0) {
  fail("Could not reset the local database. Is PostgreSQL running and is the password in DATABASE_URL right?");
}
if (run(["-f", file]).status !== 0) {
  fail(`Restore failed. Your local database may be empty now; fix the error and run npm run db:pull again.`);
}
console.log("\n✔ Local database now matches the live site. Pictures load from https://sqcf.dndlab.xyz/media.\n");
