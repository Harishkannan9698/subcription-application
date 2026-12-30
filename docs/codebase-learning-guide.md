# SubscribeBox — Complete Codebase Learning Guide

A file-by-file map of the actual SubscribeBox repository so you can navigate, explain, and safely modify every layer.

---

## 1. Root Project Files

| File | Purpose | What It Contains | Used By | What Breaks If Misconfigured |
| --- | --- | --- | --- | --- |
| [package.json](../package.json) | Root monorepo scripts | `install:all`, `dev` (runs backend + frontend via `concurrently`), `server`, `client`, `build`, `lint` | Developer CLI | Running `npm run dev` or CI build commands fails |
| [.gitignore](../.gitignore) | Git secret & build exclusion | Excludes `node_modules/`, `.env`, `.env.*` (keeps `.env.example`), `dist/`, `build/`, logs, `tmp/`, `*.pem`, `*.key` | Git | Secrets or gigabytes of `node_modules` could be committed |
| [render.yaml](../render.yaml) | Render backend blueprint | `rootDir: backend`, `npm install`, `npm start`, `healthCheckPath: /api/health`, `ENABLE_CHURN_CRON: "false"`, `sync: false` secrets | Render deploy | Render deploys wrong directory or crashes without env vars |
| [README.md](../README.md) | Top-level project overview | Setup, stack, architecture, env vars, testing, links to all `docs/` | Reviewers & evaluators | Onboarding/submission becomes confusing |

---

## 2. Frontend Important Files (`frontend/`)

| File | Purpose | Key Contents | Used By | Risk If Modified Wrongly |
| --- | --- | --- | --- | --- |
| [vite.config.js](../frontend/vite.config.js) | Vite build config | React plugin, empty PostCSS override (blocks parent Tailwind bleed), manual chunks (`icons`, `vendor`, `http`) | Vite dev/build | CSS build warnings or bloated single JS chunk |
| [vercel.json](../frontend/vercel.json) | Vercel SPA routing & headers | Rewrites `/(.*) -> /index.html`, adds `nosniff`, `DENY`, `Referrer-Policy` | Vercel CDN | Refreshing `/admin/churn` returns `404` |
| [src/main.jsx](../frontend/src/main.jsx) | React entry point | `createRoot`, `StrictMode`, `<App />`, global `./index.css` | `index.html` | App fails to mount |
| [src/App.jsx](../frontend/src/App.jsx) | Router & code splitting | `ToastProvider`, `AuthProvider`, `BrowserRouter`, lazy imports for all 16 Customer/Admin pages, `ProtectedRoute`/`RoleBasedRoute` | `main.jsx` | Broken routes, exposed portals, larger initial bundle |
| [src/services/api.js](../frontend/src/services/api.js) | Shared Axios client | `VITE_API_BASE_URL` (dev-only localhost fallback), `localStorage` JWT helpers, Bearer request interceptor, `401` logout interceptor | Every `src/services/*.js` | All API requests fail or expired tokens stay stuck |
| [src/context/AuthContext.jsx](../frontend/src/context/AuthContext.jsx) | Global auth state | `user`, `token`, `isAuthenticated`, `isLoading`, session restore via `/api/auth/me`, `login`, `register`, `logout`, `refreshUser` | `useAuth()`, `App.jsx` | Infinite loading screens or broken login/logout |
| [src/components/common/ProtectedRoute.jsx](../frontend/src/components/common/ProtectedRoute.jsx) | Auth route guard | Shows loading screen while restoring session; redirects unauthenticated users to `/login` | Customer & Admin routes | Brief flash of protected UI before redirect |
| [src/components/common/RoleBasedRoute.jsx](../frontend/src/components/common/RoleBasedRoute.jsx) | Role route guard | Redirects `customer` away from `/admin/*` and vice versa | Customer & Admin routes | Confusing UX when wrong role visits URL |
| [src/components/navigation/DashboardHeader.jsx](../frontend/src/components/navigation/DashboardHeader.jsx) | Top bar shell | Mobile menu button, page title, admin Global Search trigger, `NotificationCenter`, user dropdown | `CustomerLayout`, `AdminLayout` | Header nav / notifications break across all portals |
| [src/components/navigation/NotificationCenter.jsx](../frontend/src/components/navigation/NotificationCenter.jsx) | Live notification bell | Calls `/api/notifications`, unread dot, mark read, mark all read, **Load more** | `DashboardHeader` | Unread badge or read actions fail |
| [src/components/navigation/GlobalSearchModal.jsx](../frontend/src/components/navigation/GlobalSearchModal.jsx) | Admin search dialog | Debounced (`300ms`) calls to `/api/admin/search` | `DashboardHeader` (admin) | Excess API spam or broken search results |
| [src/components/onboarding/CustomerOnboardingModal.jsx](../frontend/src/components/onboarding/CustomerOnboardingModal.jsx) | First-time welcome modal | 3-step skippable setup persisted via `PATCH /api/auth/onboarding` | `CustomerOverviewPage` | Modal repeats on every visit |
| [src/components/tables/Pagination.jsx](../frontend/src/components/tables/Pagination.jsx) | Windowed pagination | Renders max ~7 visible page buttons with `…` ellipsis | All tables | Overflowing buttons on large datasets |

**Frontend Pages:**
- **Public (`src/pages/public/`):** `LandingPage.jsx`, `PricingPage.jsx`, `NotFoundPage.jsx`
- **Auth (`src/pages/auth/`):** `LoginPage.jsx`, `RegisterPage.jsx`, `ForgotPasswordPage.jsx` *(UI demo only)*
- **Customer (`src/pages/customer/`):** `CustomerOverviewPage.jsx`, `CustomerSubscriptionPage.jsx`, `CheckoutSuccessPage.jsx`, `CheckoutCancelPage.jsx`, `CustomerBillingPage.jsx`, `CustomerProfilePage.jsx` *(read-only)*, `CustomerSettingsPage.jsx`
- **Admin (`src/pages/admin/`):** `AdminOverviewPage.jsx`, `AdminCustomersPage.jsx`, `AdminSubscriptionsPage.jsx`, `AdminInvoicesPage.jsx`, `AdminChurnPage.jsx`, `AdminRetentionPage.jsx`, `AdminEmailsPage.jsx`, `ReportsPage.jsx`, `AdminSettingsPage.jsx`

---

## 3. Backend Important Files (`backend/`)

| File | Purpose | Key Contents | Used By | Risk If Modified Wrongly |
| --- | --- | --- | --- | --- |
| [server.js](../backend/server.js) | Process bootstrap | `validateEnv()` (exits `1` in prod if invalid), `connectDatabase()`, `app.listen`, conditional cron startup, `SIGINT`/`SIGTERM` shutdown | `npm start`, `npm run dev` | Production runs misconfigured or hangs on shutdown |
| [app.js](../backend/app.js) | Express pipeline | `trust proxy`, `x-powered-by` off, `requestIdMiddleware`, `helmet`, multi-origin `cors`, `morgan`, `express.raw` webhooks **before** `express.json(100kb)`, `apiRateLimiter`, all routers, `notFoundMiddleware`, `errorMiddleware` | `server.js`, `tests/*.test.js` | Moving `express.json` above webhooks breaks Stripe signatures |
| [config/env.js](../backend/config/env.js) | Central env loader | Reads `backend/.env`, supports `MONGODB_URI`/`MONGO_URI`, comma-separated `FRONTEND_URL`, rejects `sk_live_*` | Entire backend | Missing secrets or accidental localhost fallback in prod |
| [config/db.js](../backend/config/db.js) | Mongoose connection | `connectTimeoutMS: 10000`, `socketTimeoutMS: 20000`, `maxPoolSize: 10`, credential-redacted logs, `connected`/`reconnected`/`disconnected`/`error` listeners | `server.js`, `healthRoutes.js` | Unmonitored DB drops or leaked connection strings in logs |
| [config/plans.js](../backend/config/plans.js) | Authoritative plan catalog | Starter (`$9`/`$90`), Professional (`$19`/`$190`), Enterprise (`$49`/`$490`), 7-day trial, Price ID forward/reverse lookup | Checkout, sync, analytics | Price mismatch or checkout failure |
| [config/stripe.js](../backend/config/stripe.js) | Lazy Stripe SDK | Rejects `sk_live_*`, `timeout: 15000`, `maxNetworkRetries: 2` | Subscriptions, webhooks | Accidental live charges or hung requests |
| [config/gemini.js](../backend/config/gemini.js) | Lazy Gemini SDK | `gemini-2.5-flash` default, 20s timeout, key redaction | `geminiRetentionService.js` | Exposed API key or silent hang |
| [config/email.js](../backend/config/email.js) | Lazy Nodemailer SMTP | `connectionTimeout: 10s`, `greetingTimeout: 10s`, `socketTimeout: 15s`, secret redaction | `emailService`, `emailController` | Leaked SMTP password or hung send |
| [utils/logger.js](../backend/utils/logger.js) | Structured JSON logger | Redacts `password`, `token`, `Bearer`, `sk_*`, `whsec_*`, `mongodb+srv://...` | `errorMiddleware`, `db`, `churnScoringJob` | Secrets leaked into platform logs |
| [middleware/requestIdMiddleware.js](../backend/middleware/requestIdMiddleware.js) | Correlation IDs | Accepts safe `X-Request-Id` or generates UUID | `app.js`, `errorMiddleware` | Harder production error tracing |
| [middleware/authMiddleware.js](../backend/middleware/authMiddleware.js) | JWT verification | Verifies signature/expiry, reloads live `User` from MongoDB, blocks inactive users | Protected routes | Revoked/deactivated accounts keep access |
| [middleware/roleMiddleware.js](../backend/middleware/roleMiddleware.js) | RBAC guard | `authorizeRoles(...roles)` → `401` / `403` | Customer & Admin routers | Privilege escalation |
| [middleware/rateLimitMiddleware.js](../backend/middleware/rateLimitMiddleware.js) | Brute-force & DoS guard | `authRateLimiter` (25/15m), `apiRateLimiter` (300/15m, skips health probes) | `authRoutes`, `app.js` | Rate-limiting health checks or credential stuffing |
| [middleware/errorMiddleware.js](../backend/middleware/errorMiddleware.js) | Error normalizer | Maps `SyntaxError`, `11000`, `ValidationError`, `CastError`, `CORS_ORIGIN_DENIED`, hides prod stacks | `app.js` | Leaked stack traces or inconsistent JSON errors |
| [jobs/churnScoringJob.js](../backend/jobs/churnScoringJob.js) | Scheduled churn run | `node-cron` + in-process overlap lock + structured logs | `server.js`, `churnController` | Duplicate overlapping scoring runs |
| [scripts/createAdmin.js](../backend/scripts/createAdmin.js) | Manual admin seed | Reads `ADMIN_*` env vars, hashes password, skips if email exists | `npm --prefix backend run seed:admin` | Never auto-runs on startup |
| [tests/*.test.js](../backend/tests/) | Automated `node:test` suite | 34 tests across 9 suites covering rules, CSV, Gemini, templates, auth, RBAC, HTTP security, notifications, search, probes | `npm --prefix backend test` | Regressions go unnoticed |

*(See [backend-learning-guide.md](backend-learning-guide.md) and [database-learning-guide.md](database-learning-guide.md) for every route, controller, service, and all 9 Mongoose models.)*

