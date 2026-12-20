// Prepares the free hosting (Render + Vercel + Supabase, docs/HUONG-DAN-DEPLOY.md):
//   node hosting.mjs             first run: creates .env.hosting to fill in;
//                                then: tables and data go to Supabase, and the
//                                settings for both hosts to .env.render/.env.vercel
//   node hosting.mjs --replace   copies again, over the data that is there
// Needs Docker Desktop, backend/.env.dev and `pnpm install` in backend.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

process.chdir(import.meta.dirname);

const CONTAINER = "ecommerce-postgres";

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const readEnv = (file) => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});

function run(command, args, { env = {}, input, cwd } = {}) {
  const result = spawnSync(command, args, {
    env: { ...process.env, ...env },
    encoding: "utf8",
    maxBuffer: Infinity,
    input,
    cwd,
  });
  if (result.error) fail(`Không chạy được ${command}: ${result.error.message}`);
  return { ok: result.status === 0, stdout: result.stdout, stderr: result.stderr };
}

// --- Settings -----------------------------------------------------------
if (!existsSync(".env.hosting")) {
  writeFileSync(
    ".env.hosting",
    `# Supabase > nút "Connect" > "Session pooler" (cổng 5432): chép nguyên địa chỉ,
# cứ để nguyên phần trong ngoặc vuông và điền mật khẩu ở dòng dưới.
# Mật khẩu có dấu # hoặc dấu cách thì đặt trong cặp nháy đơn.
SUPABASE_DB_URL=
SUPABASE_DB_PASSWORD=
`,
  );
  console.log("✓ Đã tạo file .env.hosting. Điền hai dòng trong đó rồi chạy lại lệnh này.");
  process.exit(0);
}

const hosting = readEnv(".env.hosting");
if (!hosting.SUPABASE_DB_URL || !hosting.SUPABASE_DB_PASSWORD) {
  fail("Chưa điền đủ hai dòng trong file .env.hosting.");
}
let address;
try {
  address = new URL(hosting.SUPABASE_DB_URL);
} catch {
  fail("SUPABASE_DB_URL không đúng dạng postgresql://...");
}
if (address.hostname.startsWith("db.") || address.port === "6543") {
  fail('Hãy dùng địa chỉ "Session pooler" (cổng 5432), không phải "Direct connection" hay "Transaction pooler".');
}
const target = {
  DB_HOST: address.hostname,
  DB_PORT: address.port || "5432",
  DB_USERNAME: decodeURIComponent(address.username),
  DB_PASSWORD: hosting.SUPABASE_DB_PASSWORD,
  DB_NAME: address.pathname.slice(1) || "postgres",
  DB_SSL: "true",
};

const backend = readEnv("backend/.env.dev");
const frontend = readEnv("frontend/.env.dev");
if (!backend.DB_NAME) fail("Thiếu file backend/.env.dev (xem README).");
if (!run("docker", ["exec", CONTAINER, "pg_isready", "-q"]).ok) {
  fail("Cơ sở dữ liệu trên máy chưa chạy. Mở Docker Desktop và bật nó (README, Cách 1, bước 1).");
}

/** psql of the container, on Supabase. The password goes through the environment. */
function psql(input, ...args) {
  return run(
    "docker",
    ["exec", "-i", "-e", "PGPASSWORD", "-e", "PGSSLMODE=require", CONTAINER,
      "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1",
      "-h", target.DB_HOST, "-p", target.DB_PORT, "-U", target.DB_USERNAME, "-d", target.DB_NAME, ...args],
    { env: { PGPASSWORD: target.DB_PASSWORD }, input },
  );
}

// --- Tables -------------------------------------------------------------
console.log("→ Kết nối tới Supabase...");
const hello = psql("SELECT 1");
if (!hello.ok) fail(`Không kết nối được, kiểm tra địa chỉ và mật khẩu.\n${hello.stderr.trim()}`);

console.log("→ Tạo bảng...");
const migrated = run(
  process.execPath,
  ["-r", "ts-node/register", "-r", "tsconfig-paths/register", "./node_modules/typeorm/cli.js",
    "migration:run", "-d", "src/config/database/data-source.ts"],
  { cwd: "backend", env: target },
);
if (!migrated.ok) fail(`Không tạo được bảng.\n${`${migrated.stdout}${migrated.stderr}`.slice(-1500)}`);

// --- Data ---------------------------------------------------------------
const existing = psql('SELECT (SELECT count(*) FROM product) + (SELECT count(*) FROM "user")');
if (!existing.ok) fail(existing.stderr.trim());

if (existing.stdout.trim() !== "0" && !process.argv.includes("--replace")) {
  console.log("• Supabase đã có dữ liệu nên giữ nguyên. Muốn XÓA và chép lại từ máy này: node hosting.mjs --replace");
} else {
  console.log("→ Chép dữ liệu...");
  const dump = run("docker", [
    "exec", CONTAINER, "pg_dump", "-U", backend.DB_USERNAME || "postgres", "-d", backend.DB_NAME,
    "--data-only", "--no-owner", "--schema=public",
    // Sign-ins and email links of this computer are worth nothing there.
    "--exclude-table=migrations", "--exclude-table=session", "--exclude-table=verification",
  ]);
  if (!dump.ok) fail(`Không đọc được dữ liệu trên máy.\n${dump.stderr.trim()}`);

  // All or nothing. The migrations fill some tables, hence the TRUNCATE;
  // "replica" skips the foreign key checks, so the order does not matter.
  const copied = psql(
    `SET session_replication_role = replica;
DO $$ BEGIN
  EXECUTE (SELECT 'TRUNCATE ' || string_agg(format('public.%I', tablename), ', ')
           FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'migrations');
END $$;
${dump.stdout}`,
    "--single-transaction", "-o", "/dev/null",
  );
  if (!copied.ok) fail(`Chưa chép được, Supabase giữ nguyên như trước.\n${copied.stderr.trim().slice(0, 1500)}`);
  const products = psql("SELECT count(*) FROM product WHERE deleted_at IS NULL");
  console.log(`✓ Đã chép ${products.stdout.trim()} sản phẩm cùng tài khoản và đơn hàng.`);
}

const open = psql(
  `SELECT count(*) FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')`,
);
if (open.stdout.trim() !== "0") {
  console.warn("! Người ngoài còn đọc được bảng qua Data API. Tắt nó: Supabase > Project Settings > Data API.");
}

// --- Settings of both hosts ---------------------------------------------
// A second run keeps the secrets and the addresses that are already in use.
const previous = { ...readEnv(".env.render"), ...readEnv(".env.vercel") };
const secret = (name) => previous[name] || randomBytes(32).toString("hex");
const pick = (source, names) => Object.fromEntries(names.map((name) => [name, source[name] ?? ""]));
// parseEnv reads no escapes: choose a quote that the value does not contain.
const quote = (value) =>
  /^[\w@%+=:,./-]*$/.test(value) ? value : ["'", '"', "`"].map((q) => `${q}${value}${q}`).find((_, i) => !value.includes("'\"`"[i])) ?? value;
const lines = (values, format = String) =>
  Object.entries(values).map(([name, value]) => `${name}=${format(value)}\n`).join("");

const secrets = { BETTER_AUTH_SECRET: secret("BETTER_AUTH_SECRET"), INTERNAL_API_SECRET: secret("INTERNAL_API_SECRET") };

// Render asks for the values one by one: no quotes there.
writeFileSync(".env.render", lines({
  ...pick(target, ["DB_HOST", "DB_USERNAME", "DB_PASSWORD"]),
  ...secrets,
  CLIENT_URL: previous.CLIENT_URL || "https://example.com",
  ...pick(backend, ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_BUCKET_NAME"]),
}));

// Vercel takes the whole file: leave out the services that are not set up.
const vercel = {
  ...secrets,
  ...target,
  // Transaction pooler: many short-lived servers share few connections.
  DB_PORT: "6543",
  DB_POOL_MAX: "3",
  ...pick(backend, ["SMTP_USER", "SMTP_PASS", "SMTP_FROM"]),
  ...pick(frontend, ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
};
writeFileSync(".env.vercel", lines({
  // The address of Render, filled in by hand once it is known.
  NEXT_PUBLIC_API_URL: previous.NEXT_PUBLIC_API_URL || "",
  ...Object.fromEntries(Object.entries(vercel).filter(([, value]) => value)),
}, quote));
console.log("✓ Đã ghi .env.render và .env.vercel: giá trị để điền vào hai trang đó (file bí mật, đừng gửi cho ai).");
