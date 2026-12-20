// Puts the store of this computer on a temporary public address:
//   node demo.mjs         start, or update a running one (same address)
//   node demo.mjs stop    take it offline
// Needs Docker Desktop, Node.js 22 and a filled in backend/.env.dev.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

process.chdir(import.meta.dirname);

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

let settings = {};

/** Runs docker; with `quiet` the output is returned instead of shown. */
function docker(args, { quiet = false } = {}) {
  const result = spawnSync("docker", args, {
    env: { ...process.env, ...settings },
    encoding: "utf8",
    stdio: quiet ? "pipe" : "inherit",
  });
  if (result.error) fail("Không chạy được Docker. Hãy cài và mở Docker Desktop.");
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

const compose = (...args) => ["compose", "-f", "docker-compose.demo.yml", ...args];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Only there so that compose does not warn about unset variables.
const placeholders = { APP_URL: "http://localhost", BETTER_AUTH_SECRET: "-", INTERNAL_API_SECRET: "-" };

if (!docker(["info"], { quiet: true }).ok) fail("Docker chưa chạy. Hãy mở Docker Desktop rồi thử lại.");
if (!existsSync("backend/.env.dev")) fail("Thiếu file backend/.env.dev (xem README).");

const dev = parseEnv(readFileSync("backend/.env.dev", "utf8"));
const shared = Object.fromEntries(
  Object.entries(dev).filter(([name]) => /^(DB|SMTP|SUPABASE|PAYOS)_/.test(name)),
);
settings = { ...shared, ...placeholders };

if (process.argv[2] === "stop") {
  if (!docker(compose("down")).ok) fail("Chưa tắt được.");
  console.log("✓ Đã tắt. Địa chỉ cũ không còn mở được.");
  process.exit(0);
}

console.log("→ Bật cơ sở dữ liệu...");
if (!docker(["compose", "-f", "backend/docker-compose.dev.yml", "up", "-d"]).ok) fail("Không bật được cơ sở dữ liệu.");

// The address is only known once the tunnel runs, and the pages are built with it.
console.log("→ Lấy địa chỉ công khai...");
/** The address in the log; a restarted tunnel has several, the last one counts. */
function currentAddress() {
  const { output } = docker(compose("logs", "tunnel"), { quiet: true });
  return output.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/g)?.at(-1);
}
// Cloudflare answers 530 for a tunnel it has lost, e.g. after the computer slept.
let address = currentAddress();
const alive =
  address && (await fetch(address, { redirect: "manual" }).then((r) => r.status !== 530, () => false));
if (!alive) {
  address = undefined;
  docker(compose("down"), { quiet: true });
  if (!docker(compose("up", "-d", "--no-deps", "tunnel")).ok) fail("Không mở được đường truyền.");
}
for (let i = 0; i < 30 && !address; i++) {
  await sleep(1000);
  address = currentAddress();
}
if (!address) fail("Cloudflare chưa cấp địa chỉ. Đợi vài phút rồi chạy lại.");

settings = {
  ...shared,
  APP_URL: address,
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  INTERNAL_API_SECRET: randomBytes(32).toString("hex"),
};
console.log(`→ Dựng cửa hàng cho ${address} (vài phút)...`);
if (!docker(compose("up", "-d", "--build")).ok) {
  settings = { ...shared, ...placeholders };
  docker(compose("down"), { quiet: true });
  fail("Không chạy được, đã tắt lại. Xem lỗi ở trên.");
}

let open = false;
for (let i = 0; i < 40 && !open; i++) {
  open = await fetch(`${address}/robots.txt`).then((r) => r.ok, () => false);
  if (!open) await sleep(3000);
}
console.log(
  open
    ? `\n✓ Ai có đường link này đều xem được:\n\n   ${address}\n`
    : `\n! Đã chạy nhưng máy này chưa mở được ${address}. Thử lại bằng điện thoại sau một phút.\n`,
);
console.log("Tắt máy hoặc để máy ngủ thì web cũng tắt. Muốn tắt web: node demo.mjs stop");
