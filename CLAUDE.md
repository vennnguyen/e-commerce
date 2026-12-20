# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two independent pnpm projects (no root workspace). Run every command from inside the relevant folder.

- `backend/`: NestJS 11 + TypeORM + PostgreSQL REST API (port 8080)
- `frontend/`: Next.js 16 (App Router, React 19, React Compiler) + better-auth + next-intl + TanStack Query + shadcn/ui (port 3000)

`frontend/CLAUDE.md` / `frontend/AGENTS.md` apply to frontend work: Next.js 16 has breaking changes, so read the docs in `frontend/node_modules/next/dist/docs/` before writing Next.js code.

## Roadmap and reference API

The product is an online store for mobile phones. Work proceeds in four phases:

1. Environment, backend/frontend/database bootstrap, better-auth, CI/CD with GitHub Actions
2. Catalog (category, product variants, inventory, pricing), cart, PayOS payment, user account management
3. i18n (next-intl on the frontend, nestjs-i18n on the backend), admin panel, landing page and hero section
4. Elasticsearch/ELK search, monitoring (Axiom logs, Sentry errors), production deployment (Docker, nginx, VPS)

Planned services that are not wired up yet: Axiom, Sentry.

**The backend API must match the reference spec.** The spec is published at `https://api-ecommerce.mtikcodepro.com/docs-json` (Swagger UI: `/docs`). Fetch it before adding or changing an endpoint, and match its paths, HTTP methods, operationIds, DTO names and Swagger tags. Points worth knowing:

- The spec shows numeric ids; this codebase uses uuidv7 strings everywhere (validate path ids with `ParseUUIDPipe`). Keep it that way.
- Updates use **`PUT /:id`**, not `PATCH`, everywhere except the payments status routes (`PATCH /payments/{id}/complete|refund`), `PATCH /profile` and `PATCH /profile/addresses/{id}`.
- The current user's addresses live under `/profile/addresses` (`ProfileModule` uses `AddressService`; there is no `/address` route). There is no generic `/user` CRUD, only `GET /user/get-user`, where non-admins may only read themselves. Profile and address routes reject guests (anonymous users) with 403.
- **Deliberate deviation:** addresses take `provinceCode` + `wardCode` (2-level, after the 07/2025 reform abolished districts), not the spec's free-text `city`/`district`/`ward`. The backend validates them and copies the names into `city`/`ward`; `district` is null on new addresses. The selects read `GET /locations/provinces` and `/locations/provinces/{code}/wards`, which are public and not in the spec.
- Image upload is multipart (`POST /product-image/upload` and `/upload-and-create`, field `files`, at most 10 files of 5 MB each). Images are stored in Supabase.
- Search exists twice: `/product/search|suggest` queries Postgres, and `/elk-product/search|suggest` queries Elasticsearch. `/elk-product/suggest` also returns `id`, `price` and `imageUrl`.
- Merging an anonymous user's cart into their new account is a server-to-server call, `POST /internal/cart/merge`, guarded by `x-internal-secret` like `internal/email`.
- Content translations are separate tables managed under `/i18n/...` (per category, product, option, option value and attribute). Catalog GET endpoints take a `locale` query param. `GET|PUT /i18n/products/{id}/content/{locale}` (every text of one product), `?includeInactive=true` on `/i18n/locales` and `locale` on the product lists and favorites are our additions.

## Commands

Local infrastructure (Postgres on host port **5433**, chosen so it does not clash with a natively installed Postgres on 5432; Redis on 36379; Elasticsearch on 9200, without a password and bound to localhost):
```bash
cd backend && docker compose -f docker-compose.dev.yml up -d
```

Backend (`cd backend`):
```bash
pnpm start:dev                 # watch mode; Swagger at http://localhost:8080/docs
pnpm build
pnpm lint                      # eslint --fix
pnpm test                      # jest, specs are src/**/*.spec.ts
pnpm test -- src/app/category/category.controller.spec.ts   # single file
pnpm test -- -t "should be defined"                         # single test by name
pnpm migration:generate src/migrations/<Name>   # diff entities -> new migration
pnpm migration:run | migration:revert | migration:show
pnpm seed:demo seed-data/demo-catalog.json seed-data/images   # demo catalog (DEMO- SKUs), idempotent
pnpm seed:demo --purge                                        # hard-delete every DEMO- product and its image files
```
`seed:demo` goes through the real services (no HTTP, no admin session). Images are `<SKU>-<n>.jpg|png|webp` files (1 is primary); a rerun attaches images to demo products that still have none. `backend/seed-data/` is gitignored: the catalog facts come from a retailer and must not be committed or shipped.
`test:e2e` points to `test/jest-e2e.json`, which does not exist yet. The existing specs only check that controllers construct. Provide services as `{ provide: X, useValue: {} }` mocks, and include `SessionAuthService` for any controller that uses `@RequireRoles`/`AuthGuard`. `uuid@14` is ESM-only, so Jest maps it to `test/mocks/uuid.ts` (see `moduleNameMapper` in `package.json`).

Frontend (`cd frontend`):
```bash
pnpm dev      # loads .env.dev via dotenv-cli
pnpm build
pnpm lint
pnpm test:e2e                                    # browser tests (Playwright, installed Chrome), about 3 min
E2E_SKIP_BUILD=1 pnpm test:e2e                   # reuse the last builds (only test files changed)
pnpm exec playwright test access -g "mạng chậm"  # rerun some tests on the database of the last run
```
The browser tests in `frontend/e2e` are the frontend's only tests. `prepare.mjs` drops and recreates the `ecommerce_e2e` database on the dev Postgres, seeds `catalog.json` (made-up products) through `seed:demo`, and builds both apps; Playwright then starts them on 8090 and 3090. Every setting is in `env.mjs`, which blanks payOS, Supabase, Redis and Elasticsearch and gives SMTP a fake login (nothing can be sent): give a new optional service an empty value there too. Accounts are inserted with SQL (`createUser`), never through sign-up, which would send an email. Tests run in parallel on one database: give a test its own product when it checks exact stock.

Production stack (repo root; needs a root `.env`, see `.env.example`):
```bash
docker compose up -d --build                                                # HTTP
./deploy.sh [domain]     # on a Linux server: creates .env, HTTPS, build and start; without a domain uses <ip>.sslip.io
```
`deploy.sh` writes `DOMAIN`, `APP_URL` and `COMPOSE_FILE` to `.env`, so plain `docker compose` commands then include `docker-compose.https.yml`. There `nginx/certbot.sh` (certbot container) puts a self-signed certificate in the `certs` volume, requests the real one over HTTP-01, renews it, and writes `/certs/version` last; `nginx/start-https.sh` reloads nginx when that file changes. To test it without a server, point `ACME_SERVER` at Pebble and use `127-0-0-1.sslip.io`. Shell scripts must keep LF endings (`.gitattributes`). `node demo.mjs` (`docker-compose.demo.yml`) shows the store of this computer on a temporary `trycloudflare.com` address: it starts the tunnel first, because the frontend image is built with the address, and shares the **dev** database, Redis and Elasticsearch over the `backend_default` network. Only nginx is published: `/api/v1` goes to the backend (`/api/v1/internal` answers 404), everything else to the frontend. A one-shot `migrate` service runs the compiled migrations (`migration:run:prod`) before the backend starts. `NEXT_PUBLIC_*` values are fixed at image build time, so server code that needs the backend reads `API_INTERNAL_URL` first (`getPublicApiRoot`). `output: "standalone"` is on only with `NEXT_OUTPUT=standalone`, because `next start` does not support it. When you add an env var, also add it to `docker-compose.yml` and the root `.env.example`.

Free hosting (step-by-step guide for the owner: `docs/HUONG-DAN-DEPLOY.md`; keep it in step with `render.yaml` and `hosting.mjs`): backend on Render (`render.yaml`, start command `backend/start-hosted.sh` = migrations, then the app), frontend on Vercel (`frontend/vercel.json`, root directory `frontend`), Postgres and images on Supabase. `node hosting.mjs` reads the gitignored `.env.hosting`, migrates Supabase, copies the dev data there and writes `.env.render` / `.env.vercel` with the values for both hosts. What that setup needs from the code: `DB_SSL=true` on both apps; Render uses Supabase's session pooler (5432), Vercel the transaction pooler (6543) with `DB_POOL_MAX=3`, so better-auth's pool must not rely on session state; a request body on Vercel is at most 4.5 MB, so images are sent one per request and big ones are shrunk in the browser (`lib/shrink-image.ts`); timeouts towards the backend are long because Render takes up to a minute to wake. `NEXT_PUBLIC_APP_URL` defaults to the Vercel production address (`next.config.ts`). Supabase serves `public` tables to its public key: `CloseSupabaseDataApi` revokes that, also for tables of later migrations.

CI (`.github/workflows/ci.yml`) runs on every push to `main` and on every PR. The backend job runs `eslint` without `--fix`, then build and test; the frontend job runs lint and `next build`, which includes the TypeScript check; the `e2e` job runs the browser tests against a Postgres service and uploads the report when it fails. All jobs use Node 22, pnpm 11.20.0 and `pnpm install --frozen-lockfile`, so commit the lockfile whenever dependencies change. The components in `frontend/src/components/ui` are Radix-based shadcn components, even though `components.json` says `base-nova`. Use `asChild` there, not Base UI's `render` prop.

## Environment

- The backend loads `.env.dev` then `.env` (`.env.prod` then `.env` when `NODE_ENV=production`). The env is validated with zod in `backend/src/config/env.validation.ts`, and startup fails if a required variable is missing: `CLIENT_URL`, `INTERNAL_API_SECRET`, `BETTER_AUTH_SECRET`, `SMTP_USER/PASS/FROM`, `DB_*`.
- `backend/.env.example` lists every variable the backend reads, plus a "planned" section for variables the code does not read yet. It is committed, so it holds local-dev defaults and empty secrets only. When you add an env var, add it there and to `env.validation.ts`.
- The migration CLI (`src/config/database/data-source.ts`) reads `.env.dev` directly, not through ConfigModule.
- The frontend needs the same `DB_*` (it connects to Postgres directly), `BETTER_AUTH_SECRET`, `INTERNAL_API_SECRET` (must match the backend), `NEXT_PUBLIC_API_URL` (the backend origin), and `GOOGLE_CLIENT_ID/SECRET`.

## Architecture: auth spans both apps

This is the main thing to understand before changing anything user- or session-related.

1. **better-auth runs inside Next.js** (`frontend/src/lib/auth/auth.ts`, mounted at `/api/auth/[...all]`). It writes the `user`, `session`, `account` and `verification` tables **directly to the shared Postgres** through `pg.Pool`. It maps fields to snake_case, generates ids with uuidv7, and uses the `anonymous` (guest users), `bearer` and `nextCookies` plugins.
2. **NestJS owns the schema.** TypeORM entities for those same tables live in `backend/src/app/user/entities` and `backend/src/app/auth/entites` (sic), and migrations are generated from them. If you change a better-auth field or table, you must update the TypeORM entity and add a migration as well, and the reverse also applies.
3. **NestJS never issues sessions.** It only validates them. `SessionAuthService` pulls the token from `Authorization: Bearer` or from the `better-auth.session_token` cookie (chunked or `__Secure-` variants; the HMAC signature after the last `.` is stripped). It then looks the token up in the `session` table. `AuthGuard` puts the `User` on `request.user`.
4. **Browser → API path.** Client code uses `frontend/src/lib/api/axios.ts`, whose base URL is `/api/nest`. The Next route `frontend/src/app/api/nest/[...path]/route.ts` resolves the better-auth session server-side and forwards the request to `${NEXT_PUBLIC_API_URL}/api/v1/...` with `Authorization: Bearer <token>`. Server components use `frontend/src/lib/api/server-api.ts` instead, which calls the backend directly and forwards cookies. The proxy forwards the body as raw bytes (binary uploads survive), appends repeated query params, and answers 204/304 with no body; axios needs an explicit `multipart/form-data` header for `FormData`, or it JSON-serializes it.
5. **Emails go the other way.** better-auth hooks call the backend's internal endpoints, `POST /api/v1/internal/email/{verification,password-reset}`, with the header `X-Internal-Secret`. Those endpoints are guarded by `InternalSecretGuard` and send through nodemailer/SMTP in `EmailService`. When the frontend itself has `SMTP_USER`/`SMTP_PASS`, it sends them instead (`auth-email-direct.ts`), because Render's free plan blocks the mail ports; change the texts in both places.
6. **Roles** (`backend/src/shared/types/enum.ts`): admin, customer and the anonymous role. better-auth assigns the anonymous role in a `databaseHooks` callback and upgrades it to `customer` on registration. The role strings must stay identical across both apps and the Postgres enum. `AnonymousUserCleanupService` (cron, 3 AM) deletes anonymous users older than 7 days that have no live session.

## Backend conventions

- **Routes.** Routes get the global prefix `api` plus URI versioning with default `v1`, so `@Controller('category')` is served at `/api/v1/category`.
- **Validation.** The global `ValidationPipe` uses `whitelist` + `forbidNonWhitelisted` + implicit conversion, so every accepted body or query field needs class-validator decorators on its DTO.
- **Authorization.** Protect routes with `@RequireRoles(UserRole.ADMIN)` from `src/core/decorators/roles-with-guard.decorator.ts`, which applies `AuthGuard` + `RolesGuard`. Use `@UseGuards(AuthGuard)` alone for "any logged-in user"; guests count, because every visitor gets an anonymous better-auth user. Read that user with the `@CurrentUser()` param decorator (`src/core/decorators/current-user.decorator.ts`).
- **Errors.** Every error is shaped by `AllExceptionsFilter` through `src/shared/helpers/api-error-response.ts`. Throw Nest `HttpException`s. User-facing messages are in Vietnamese, and the helpers in `src/shared/helpers/api-i18n.ts` map message keys to Vietnamese text.
- **Entities.** Entities extend `BaseUuidEntity` (uuidv7 `id` assigned in `@BeforeInsert`, plus `createdAt`/`updatedAt` timestamptz). `SnakeNamingStrategy` maps camelCase properties to snake_case columns. `synchronize` is always false, so every schema change needs a migration. `InitialSchema1793000000000` is the baseline that creates the pre-existing tables on an empty database; it skips itself when `user` already exists, so never edit it, only add new migrations after it. Money columns use `numeric(18,2)` with `decimal-column.transformer.ts`.
- **Product model.** A product has options, option values, variants and attributes; variants link to option values through `variant_option_value`. Catalog listing and the Postgres search are `ProductSearchService` (TypeORM query builders); free text in the store goes through `ElkProductModule`. As in the reference spec there is no `GET /product`: catalog listing is `GET /product/search` with an empty `query` (its `categoryId` filter includes subcategories), and `/featured` and `/landing` return the same paged `{products, total, page, limit, totalPages}` shape.
- **Images.** `StorageService` (`src/app/storage`) talks to Supabase Storage over its REST API with the secret key (`sb_secret_...` goes on the `apikey` header only; a legacy `service_role` JWT also goes on `Authorization`); the `SUPABASE_*` vars are optional and upload answers 503 without them. Rows store the object key (`product-<id>/<uuidv7>.<ext>`), never a URL: build URLs at response time with `StorageService.publicUrl()`. Uploads are checked by magic bytes (JPEG/PNG/GIF/WebP), not by the client's Content-Type. At most one `is_primary` image per product (partial unique index); deleting the primary promotes the next one.
- **Cache (Redis).** `src/app/cache` (global module). Redis is optional and fails open: without `REDIS_URL`/`REDIS_HOST`, or while the server is down, reads go to Postgres and the throttler counts in memory. `CacheService.wrap(CATALOG_CACHE, key, load)` caches public catalog reads (categories, plain listings, featured/landing, product detail) for `CACHE_TTL_SECONDS`; free-text and price-range searches, pricing, cart and orders are never cached. Every write that changes a category, product, image or **stock** must call `cache.invalidate(CATALOG_CACHE)` after its transaction commits (in `OrderService`, use `stockTransaction`). Invalidation swaps a version key, so it drops the whole namespace. Keys are prefixed with `DB_NAME`. SQL run by hand does not invalidate; reconnecting or restarting the backend does.
- **Search (Elasticsearch).** `ElkProductModule` (`src/app/elk-product`), called with fetch. Optional and fails open: without `ELASTICSEARCH_NODE`, before the first sync and while the server is away, `ElkProductService` answers from `ProductSearchService` in the same shape. The index only decides which products match and their order; rows are then read from Postgres (`findByIds`). `ProductIndexerService` runs a diff sync (hash per product) at startup, 1 s after any `cache.invalidate(CATALOG_CACHE)` and every 10 minutes, so a catalog write needs nothing beyond that invalidation. Mapping and queries live in `product-index.ts`; the index name contains a hash of the mapping, so changing it builds a new index and drops the old one. A query uses the first of three match levels that finds anything (`words`, `details`, `typos`). In production Elasticsearch runs only with `COMPOSE_PROFILES=search`.
- **Cart.** One `cart` per user (guests included) and one `cart_item` per product or variant; prices are never stored, `CartService` reprices on every read and marks lines `available` / `insufficient_stock` / `out_of_stock` / `unavailable` (only `available` lines count in `subtotal`). Every cart route returns the whole cart. Guest carts merge on sign-in/sign-up through better-auth `onLinkAccount` → `POST /internal/cart/merge`, which runs before better-auth deletes the anonymous user. The cart holds at most one coupon (`/cart/coupon`), re-checked on every read: one that stops applying stays attached with `coupon.valid: false` and gives no discount. The cart view also estimates `shippingFee` (`ShippingService`: flat `SHIPPING_FLAT_FEE`, free from `SHIPPING_FREE_THRESHOLD` of subtotal minus discount).
- **Orders.** `POST /cart/checkout` (in `OrderModule`'s `CheckoutController`, so `CartModule` does not depend on orders) and `POST /orders` ("buy now") share `OrderService.place`. Registered users only: guests get 403. The recipient comes from the address book (`addressId`, default otherwise), not from the spec's free-text customer fields. Prices, the address and the coupon code are snapshots on `orders`/`order_item` (the table is `orders` because ORDER is reserved). Stock is taken at placement by conditional UPDATEs (`stock >= qty`, never negative; a variant change re-syncs the product's sum) and released on cancel. `DELETE /orders/:id` cancels, it never deletes. Only admins change `status` (`ORDER_TRANSITIONS`). Items and coupon are editable only while `pending` + `unpaid` with no payment method chosen. An admin can confirm only a COD or paid order; delivering a COD order completes its payment. Unpaid pending orders past `expiresAt` (`ORDER_PAYMENT_TIMEOUT_MINUTES`) are cancelled by a cron every minute. Order numbers come from the `order_number_seq` sequence.
- **Payments.** `PaymentModule` (COD + bank transfer through payOS; vnpay/momo/zalopay answer 400). `PayosClient` (`src/app/payos`) calls the payOS REST API with fetch; the `PAYOS_*` keys are optional and bank transfer answers 503 without them. `POST /payments` records one attempt per choice, and choosing again cancels the pending one (an open link for the same total is returned as is). COD clears the order's `expiresAt`; a payOS link expires with the order. The payOS `orderCode` comes from `payos_order_code_seq`. The link is created outside the DB transaction and attached in a second one, which rejects with 409 if the order changed meanwhile. Payment state comes only from the signed webhook (`POST /payments/webhook/payos`, raw body, unknown codes answer 200 for payOS's test call) or from asking payOS (`/:id/status`, `/return/payos`); the return URL's query params are unsigned. Lock order before payment, everywhere. Cancelling or expiring an order closes its pending payments and cancels their payOS links after commit. Money that arrives after a cancel is still recorded as paid, for an admin to refund (`PATCH /payments/:id/refund`, cancelled or delivered orders only).
- **Coupons.** Codes are stored upper-case and are unique among coupons that are not soft-deleted. The rules live in `coupon-rules.ts` (a pure function with unit tests). `usedCount` and `coupon_usage` (one row per order, for `usageLimitPerUser`) are written by checkout, not by validate or apply. `POST /coupons/validate` answers 200 with `valid: false` for a code that cannot be used. For pg enum columns, pass the TS const object as `enum` and no `enumName`: an explicit `enumName` makes `migration:generate` emit a spurious enum diff every time.
- **Reviews.** `ReviewModule`. Any registered user may review a product once (409 after that; a deleted review can be written again); guests get 403. `isVerified` means the author has a delivered order with the product, looked up on create and again on edit. Only the author edits; the author or an admin deletes (soft). Every write locks the product row and recomputes `rating_average`/`review_count` from the live reviews, then invalidates the catalog cache. The public view carries no user id, email or order id. `GET /product/:productId/reviews` is public and also returns `myReview` when a session is sent.
- **Favorites.** `FavoriteModule`, registered users only. Add and remove are idempotent. `GET /favorites` has the shape of the catalog listing; `/favorites/ids` fills in the hearts. Both leave out hidden products.
- **Categories.** `GET /category` lists active categories; `?includeInactive=true` adds hidden ones and is admin-only (401/403 otherwise; the controller resolves the user itself because the route is public). Slugs stay unique across soft-deleted rows, and a category cannot move under its own descendant.
- **Dashboard.** `DashboardModule` (`/dashboard/*`, admin only) runs raw SQL through `DataSource`. Every route takes optional `from`/`to` (`YYYY-MM-DD`, whole days in Vietnam time, both inclusive, at most 366 days, default the last 30; `dashboard-range.ts` is pure and unit-tested). Revenue means orders that are paid and not cancelled, dated by the completed payment's `paid_at`; line-based figures (top products, by category) use `line_total`, before the order discount. Admins also get `customerName`/`customerPhone` on `GET /orders/page`, and `GET /payments/page` rows carry `orderNumber`.
- **Translations.** `I18nModule` (`src/app/i18n`). The base columns are Vietnamese (`DEFAULT_LOCALE`) and are the fallback for every missing text; translating into `vi` is refused with 400, and that locale cannot be hidden, renamed or deleted. On catalog routes an unknown or hidden `locale` means the base texts, never an error. `LocaleService.resolve(code)` gives the locale or null, and cache keys must include its code. `TranslationService` is one generic service driven by the `KINDS` map. Catalog modules import `I18nModule`, never the reverse. A locale with translations cannot be deleted (409), only hidden. Saving a product keeps the ids of attributes whose texts did not change; translations hang on those ids. Error messages are not translated.
- **Locations.** `province`/`ward` rows are seeded by a migration from `src/app/location/data/vn-units-<version>.ts`, generated from thanglequoc/vietnamese-provinces-database (MIT; keep the attribution header). When units change, add a new data file and a new seed migration (upserts); never edit the old ones. Address FKs to them are `ON DELETE SET NULL`, and rows keep their copied names.
- **Booleans in query strings.** Implicit conversion turns `"false"` into `true` before `@Transform` runs, so boolean transforms must read the raw `obj[key]`, not `value` (see `toBoolean` in the product DTOs).
- **Swagger.** Swagger tags and summaries are written in Vietnamese. Response examples live centrally in `src/swagger/response-examples.ts` (`ResEx`), so add new examples there.
- **Imports.** Imports are absolute from the `src/...` root (for example `import { X } from 'src/shared/...'`).
- **Client address.** `trust proxy` covers private addresses only: nginx overwrites `X-Forwarded-For` and the Next proxy passes it on, so the throttler counts per visitor. Never publish the backend port directly, or that header can be forged. On Vercel the proxy sends the visitor's address as `x-client-ip` together with `x-internal-secret`, and the backend believes it only with the right secret.
- **Cross-cutting.** Logging uses `nestjs-pino` (inject `PinoLogger`). Every route gets a correlation-ID middleware, and a global `ThrottlerGuard` applies to all routes.

## Frontend conventions

- **Suspense.** The root layout has none on purpose: a boundary there starts every response as 200, and `notFound()` can no longer answer 404. A component that calls `useSearchParams` on a page that does not read `searchParams` needs its own boundary (see `/account`, `/auth/signin`), or `next build` fails.
- **Server components by default.** Keep pages and layouts as server components, and fetch their data there with `server-api.ts`. Put `"use client"` only on the smallest interactive leaf (a button, a form, a dropdown) and pass it data as props, rather than marking a whole page or section as a client component. This keeps the client JS bundle small, which is a stated project goal.
- **i18n.** The store is in Vietnamese only (English was removed on the owner's request, 2026-12-20: do not add it back, and write UI strings in Vietnamese); the multi-language machinery stays, and its switcher and translate buttons hide while there is one language. i18n uses next-intl **without locale routing**. The locale comes from the `NEXT_LOCALE` cookie (default `vi`), and messages are in `frontend/messages/vi.json`. Add every new UI string there. Admins can replace any of these texts per language (`/admin/locales/[code]`, stored in `locale_config`); `src/i18n/request.ts` lays them over the file, and only over keys the file has. The list of languages comes from the backend (`i18nServer.locales()`): a hidden one falls back to `vi`, and one without a message file shows the Vietnamese texts.
- **Imports and components.** The `@/` alias maps to `frontend/src`. The shadcn/ui primitives in `src/components/ui` are generated (see `components.json`); feature components sit next to them by domain (`auth/`, `header/`).
- **Data and forms.** Data fetching uses TanStack Query (`src/provider/query-provider.tsx`, `src/lib/query-client.ts`), and forms use react-hook-form + zod. Use `useWatch`, not `watch()`, which the React Compiler lint rejects.
- **Support pages.** `/support`, `/support/[slug]`, `/terms` and `/privacy` are listed in `components/support/support-pages.ts`; their texts are in `support.*` of `vi.json`. They describe what the code does (cancelling, payment deadline, data kept), so update them when those rules change, and do not add promises the owner has not made. Hotline and email are in `STORE_CONTACT` (`lib/site.ts`).
- **Storefront routes.** These are public, server-rendered catalog pages:
  - `/product/catalog`: listing via `catalogServer` in `services/catalog.server.ts`.
  - `/product/[id]`
  
  The following are client views over the shared query cache, because they are per-session:
  - `/cart`
  - `/checkout`
  - `/orders/[id]`
  - `/payment/result`: the payOS return/cancel URL.
  - `/account?tab=profile|addresses|orders|favorites` (the URL holds the tab)
  
  Admin routes live under `/admin` (the layout gates on role `admin`: guests go to sign-in, others get 404; the store header hides there): `/admin` is the dashboard (server-rendered; the range filter only changes the URL), then `orders`, `orders/[id]`, `payments`, `products`, `products/new`, `products/[id]`, `products/[id]/translations`, `categories`, `coupons`, `reviews`, `locales`, `locales/[code]`. List filters live in the URL through `history.replaceState`, called from an effect (never inside a setState updater: it updates the router while rendering).
  
  Exports of a `"use client"` module become client references in server code, so constants that a server page also reads go in a plain module (e.g. `account-tabs.ts`).
- **API calls.**
  - `serverApiGet` adds `?locale=` unless you pass `locale: null`. Pass `null` for endpoints whose query DTO rejects unknown params (e.g. `/dashboard/*`), and on prerendered routes such as the sitemap, because reading the cookie makes them dynamic.
  - It throws `ApiHttpError` with a `status`.
- **Sessions and redirects.**
  - Guests get their anonymous session on demand, through `useRequireSession()` before the first cart write, not on page view. `signIn.anonymous()` replaces whatever session the browser has, so never call it on the cached session alone: the hook asks `/auth/me` first, and `authSessionQuery` throws on 429/5xx instead of reporting "signed out".
  - Pages that need an account send guests to `/auth/signin?redirect=…`. The sign-in form follows `redirect` only for same-site paths (`safeRedirectPath`).
- **Search.** `SearchBox` (desktop dropdown and phone menu) is a combobox over `/elk-product/suggest`; `catalogServer.search` sends free text to `/elk-product/search` and plain listings to `/product/search`. The admin product list stays on Postgres, which shows a write at once.
- **Reviews and favorites.** The product page renders the first page of reviews on the server (cached, also in the JSON-LD) and passes it to the client `ProductReviews`, which refetches only for signed-in users. `FavoriteButton` is a `<button>`, so place it beside a card's `<Link>`, never inside. User-specific query keys (`["favorites", userId, …]`) include the user id.
- **Images.** Use `ProductImage`. It sends Supabase Storage URLs through `next/image` (`remotePatterns`), renders other hosts unoptimized, and shows a placeholder for a missing or broken file.
