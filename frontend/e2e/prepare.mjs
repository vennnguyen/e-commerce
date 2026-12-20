// Runs before the browser tests: an empty database with the test catalog, and
// fresh builds of both apps. E2E_SKIP_BUILD=1 reuses the last builds.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { backendEnv, database, frontendEnv } from "./env.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.dirname(here);
const backend = path.join(path.dirname(frontend), "backend");

function run(title, command, cwd, env) {
  console.log(`\n> ${title}`);
  const { status, stdout, stderr } = spawnSync(command, {
    cwd,
    env: { ...process.env, ...env },
    shell: true,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (status !== 0) {
    console.error(`${stdout}\n${stderr}`.slice(-6000));
    console.error(`\n"${command}" failed (exit ${status})`);
    process.exit(1);
  }
}

const admin = new pg.Client({ ...database, database: "postgres" });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${database.database} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${database.database}`);
await admin.end();

if (!process.env.E2E_SKIP_BUILD) {
  run("Building the backend", "pnpm build", backend, backendEnv);
}
run("Creating the tables", "pnpm migration:run:prod", backend, backendEnv);
run(
  "Loading the test catalog",
  `pnpm seed:demo "${path.join(here, "catalog.json")}" no-images`,
  backend,
  backendEnv,
);
// `next start` keeps fetched data on disk: it belongs to an earlier database.
rmSync(path.join(frontend, ".next", "cache", "fetch-cache"), {
  recursive: true,
  force: true,
});
if (!process.env.E2E_SKIP_BUILD) {
  run("Building the frontend", "pnpm build", frontend, frontendEnv);
}
