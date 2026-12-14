# AGENTS.md — frontend (Nuxt 4)

Nuxt 4 + Vue 3 + @nuxt/ui v4 + Pinia + Tailwind v4. Source in `app/`; backend is sibling `../backend/`. UI copy is **Spanish (es-MX)** — write new strings in Spanish.

## Commands (pnpm only)

- `pnpm install` — `pnpm-lock.yaml`; never npm/yarn. `postinstall` runs `nuxt prepare`.
- `pnpm dev` = `pnpm generate:types && nuxt dev` — **requires the backend up** at `$SWAGGER_URL`, otherwise the typegen step fails before Nuxt starts.
- `pnpm exec nuxt dev` — same server without typegen (useful when backend is down; `app/types/api.d.ts` is committed).
- `pnpm generate:types` — regenerates `app/types/api.d.ts` from `$SWAGGER_URL`.
- `pnpm build` / `pnpm preview` / `pnpm generate`.
- **No test, lint, or typecheck scripts** (no test files exist; `vue-tsc` is installed but unwired). Don't invent them.

## Setup + ports

- Dev server is **:5002** (`devServer.port` + `NITRO_PORT=5002`). README's `localhost:3000` is stale starter boilerplate; ignore it.
- `.env` is gitignored and there is **no `.env.example`** — create it with: `SWAGGER_URL`, `NUXT_PUBLIC_API_URL` (must include the `/api` suffix), `NITRO_PORT=5002`. (`NUXT_PUBLIC_SOCKET_URL`, `NUXT_PUBLIC_FILES` are currently set-but-unused in code.)
- `nuxt.config.ts` commits `devServer.host: '[IP_ADDRESS]'` — a literal placeholder. If `pnpm dev` can't bind, replace with `'0.0.0.0'` or `'localhost'`.
- `pnpm-workspace.yaml` sets `allowBuilds: false` for `core-js`/`esbuild`/`vue-demi`; don't run `pnpm approve-builds` to "fix" ignored build warnings.

## Auth — the non-obvious part

- The access JWT embeds `permisos` (~4.8KB) and **exceeds the ~4KB cookie limit**, so the browser silently drops the `auth_token` cookie. Token resolution order is Pinia → `localStorage.auth_token` → cookie; `auth_flag` (1-byte cookie) is the SSR "has session" signal. Do not "simplify" auth to cookie-only.
- `auth.store.refreshSession()` calls raw `$fetch(`${config.public.apiUrl}/auth/refresh`)` on purpose — using `$api`/`useApi` would recurse into the 401 handler. Leave it bypassing the plugin.
- 401 flow lives in `app/plugins/api.ts`: refresh-before-request when expired, single-flight `refreshPromise` in the store, one retry flagged `_retried`, then a single `logout()`.
- `app/middleware/auth.global.ts` guards every route: server checks cookie/`auth_flag`, client checks Pinia token; forbidden routes `throw createError({ statusCode: 404 })` (hidden, not 403) via `permisosStore.can(path)`. Opt out with a flat `definePageMeta({ skipPermissionCheck: true })` (only `/perfil` does).

## API + data conventions

- `runtimeConfig.public.apiUrl` is filled by `NUXT_PUBLIC_API_URL` and **already ends in `/api`** — service paths are prefix-less (`/auth/login`, `/dashboard/overview`). Never hardcode URLs or add `/api`.
- Adding an endpoint: pure function in `app/services/*.service.ts` typed from `components['schemas'][...]` in `~/types/api`, calling `useApi().api<T>(path, opts)`.
- Adding a screen: `app/composables/use<Dominio>.ts` (refs + `useToast()` + `getApiMessage()` from `~/utils/api-error`), zod schema in `app/schemas/*.schema.ts` (`createSchema`/`editSchema` exports), `UForm` inside `app/components/<dominio>/Drawer.vue`, page in `app/pages/<dominio>/index.vue`.
- Gate action buttons with `permisos.can(path, 'canCreate' | 'canUpdate' | 'canDelete')`, not `auth.isAdmin`.
- Dashboard: use `useDashboardData()` only. It owns global state keys (`dashboard-period`, `dashboard-account-id`, …) and four `useAsyncData` keys (`dashboard-overview`, `dashboard-breakdown`, `dashboard-debts`, `dashboard-savings`); new fetches under those keys would collide.
- Money/date formatting: `~/utils/format.ts` (`formatMoney`, `formatCompact`, `formatDate`, `monthYearLabel`, `num`) — es-MX `Intl`, MXN default. Don't hand-roll `Intl` calls.

## Estados de cuenta (statement-import)

- Backend exposes `POST /statement-imports/parse` (multipart `file` PDF), `GET /statement-imports` (paginated history: `pagina`, `registros`, `buscar`, `status`, `accountId`), `GET /statement-imports/:id` (detail with `header`, `drafts`, `checks`, `notes`, `committedTransactionIds`) and `POST /statement-imports/:id/commit`. There is **still no file endpoint**: the original PDF is not persisted, so history cannot preview/download it — the UI must say so instead of faking it.
- History lives in `useEstadosCuenta` (`historial`, `historialFiltros`, `cargarHistorial`) and `app/components/estados-cuenta/Historial.vue`; `/estados-cuenta` embeds a compact 5-row version and `?importacion=<id>` reopens a saved draft. Only `status === 'parsed'` can be reopened: `commit` returns 409 for `committed`/`failed`.
- The detail response does **not** include rejected rows (only `checks.counts.rejected`), so `resumen.rechazados` falls back to that count when a saved import is reopened.
- Swagger types `header`/`drafts`/`checks` as generic objects, so contracts live in `app/types/statement-import.ts` (mirror of `backend/src/modules/statement-import/dto/`). Keep them in sync by hand.
- `commit` revalidates every draft and has **no `indices` field**: deselected rows are still created. The checkbox selection is only for bulk edits/counting; the UI says so.
- Row validation: `app/schemas/estados-cuenta.schema.ts` (limits of `CreateTransactionDto`). Categories must be `kind === 'income'` for incomes and non-`income` for expenses.
- Screens `/estados-cuenta` and `/estados-cuenta/historial` are seeded in `../backend/src/modules/seed/data/inicio.ts` (indices 19/20). Until the seed runs, `permisos.can()` hides them and the middleware 404s.

## Generated / config — don't hand-edit

- `app/types/api.d.ts` is `openapi-typescript` output (committed). Regenerate, never edit.
- Root `tsconfig.json` is `"files": []` with project references into `.nuxt/tsconfig.*`. If types break, run `nuxt prepare`; don't add paths to the root file.
- Entry is `app/app.vue` (`UApp` + `NuxtLayout`/`NuxtPage`), not root. UI theme colors in `app/app.config.ts`; `@theme` design tokens in `app/assets/css/main.css`. Layouts: `auth`, `default`, `login`.
- Routes: `routeRules` redirects `/` → `/dashboard`; `colorMode.preference: 'dark'`.

## Nuxt docs

- Nuxt MCP is configured in `opencode.json` (`https://nuxt.com/mcp`) — use its docs tools for Nuxt/@nuxt/ui API questions instead of guessing.
