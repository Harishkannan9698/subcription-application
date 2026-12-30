# SubscribeBox — Final Submission & Evaluation Report

---

## 1. Project Summary
**SubscribeBox** is an AI-powered SaaS subscription management platform supporting the full customer and administrator lifecycle: JWT authentication & RBAC, Stripe Test Mode subscriptions with 7-day trials, webhook-synchronized invoices, customer activity tracking, transparent rule-based churn risk scoring (`0–95`), human-approved Google Gemini retention drafts, Nodemailer SMTP notifications with audit logging, live MongoDB analytics, and formula-safe streaming CSV reports.

- **GitHub Repository:** https://github.com/Harishkannan9698/subcription-plan-application.git (pushed on `main`, commit `7ea0d0e`)
- **Live Application URL (Frontend):** `<pending Vercel deployment>`
- **Live API URL (Backend):** `<pending Render deployment>`
- **2-Minute Demo Video:** `<pending recording — script ready in docs/demo-video-script.md>`

---

## 2. Implemented Features (Verified in Codebase)
- Public marketing landing page & live pricing catalog (Starter `$9`/`$90`, Professional `$19`/`$190`, Enterprise `$49`/`$490`, 7-day trial).
- Customer registration, login, bcrypt password hashing, JWT session restoration, and role-based route protection.
- Stripe Test Mode checkout, plan change, scheduled cancellation, resumption, and raw-body idempotent webhooks (with retry reclamation for failed events).
- Customer & Admin invoice management with currency-grouped summaries and ownership-verified Stripe PDF URLs.
- Customer activity tracking (server + deduplicated frontend events, metadata sanitization, UTC daily aggregation).
- Deterministic rule-based churn risk engine (`+30` / `+25` / `+40`, max `95`, `LOW`/`MEDIUM`/`HIGH`, explicit `dataQuality` flags, historical snapshots, optional nightly `node-cron`).
- Google Gemini AI retention drafts (JSON validation, fence stripping, 1 repair retry, 20s timeout, `429` handling, approval-gated SMTP sending).
- Nodemailer SMTP email service (7 HTML-escaped templates, `EmailLog` audit trail, duplicate prevention, failed-email retry).
- Live Admin Analytics Dashboard (MRR, ARR, churn rate, growth, revenue/customer/subscription/churn charts, UTC date filters).
- Admin Reports & Streaming CSV Exports (5 reports, validated filters, UTF-8 BOM, RFC-4180, formula-injection neutralization, max `5,000` rows).

---

## 3. Technology Stack
- **Frontend:** React 19, Vite 6, React Router DOM 7, Axios, Lucide React, CSS3
- **Backend:** Node.js, Express 4, MongoDB Atlas, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `express-validator`, `helmet`, `cors`, `express-rate-limit`, `morgan`, `node-cron`
- **External Services:** Stripe (Test Mode), Google Gemini (`@google/genai`), Nodemailer (SMTP)
- **Testing & Deployment Config:** `node:test`, ESLint, Vercel (`frontend/vercel.json`), Render (`render.yaml`)

---

## 4. Controlled Demo Walkthroughs

### A. Customer Journey Demo
1. Open `/` → click **Explore Plans** → `/pricing` (toggle Monthly / Yearly; verify Professional is highlighted).
2. Register at `/register` → confirm automatic `customer` role & redirect to `/customer`.
3. Choose a plan → complete Stripe Test Mode Checkout (`4242 4242 4242 4242`) with 7-day trial.
4. Confirm `/customer/subscription/success` reflects **webhook-synced** status (not URL params).
5. Visit `/customer` (overview + activity), `/customer/subscription` (cancel/resume/change plan), `/customer/billing` (invoice table, details modal, Stripe PDF link), `/customer/profile`, and `/customer/settings`.

### B. Admin Journey Demo
1. Sign in as admin (bootstrapped via `npm --prefix backend run seed:admin`) → `/admin`.
2. Inspect KPI cards (MRR, ARR, Customers, Active Subs, Trials, Churn Rate) and change date filter (`7d` / `30d` / `90d` / `12m`).
3. Visit `/admin/customers`, `/admin/subscriptions`, and `/admin/invoices` (real MongoDB records + filters/modals).
4. Visit `/admin/churn` → trigger manual assessment → inspect rule points and `dataQuality` flags.
5. Visit `/admin/retention` → generate Gemini recommendation (`pending`) → edit text → click **Approve** → send to test inbox via SMTP.
6. Visit `/admin/emails` → inspect SMTP status & audit log.
7. Visit `/admin/reports` → preview report → click **Export CSV** and inspect downloaded UTF-8 CSV.

### C. Verified Churn Demo Scenarios (Executed Live Against `evaluateChurnRules()`)
| Scenario | Input Conditions | Risk Score | Level | Triggered Rules | Data Quality |
| --- | --- | --- | --- | --- | --- |
| **A (Healthy)** | Login 1d ago, steady usage (12→12), 2 paid invoices | **0** | `LOW` | `[]` | All `AVAILABLE` |
| **B (Inactive)** | Login 9d ago, steady usage, paid | **30** | `MEDIUM` | `["NO_LOGIN_7_DAYS"]` | All `AVAILABLE` |
| **C (Falling Usage)** | Login 1d ago, usage dropped 10→3 (`<50%`), paid | **25** | `LOW` | `["FALLING_USAGE"]` | All `AVAILABLE` |
| **D (Payment Fail)** | Login 1d ago, steady usage, 1 unresolved failed / `past_due` | **40** | `MEDIUM` | `["FAILED_PAYMENT"]` | All `AVAILABLE` |
| **E (All Three)** | Login 14d ago, usage 20→2, 2 failed / `past_due` | **95** | `HIGH` | All 3 | All `AVAILABLE` |
| **F (New / Missing)** | No login, 0 usage, 0 invoices (`trialing`) | **0** | `LOW` | `[]` | `MISSING` / `INSUFFICIENT` / `INSUFFICIENT` |

*(No real customer records were modified to execute these scenarios.)*

---

## 5. Testing & Deployment Status
- **Automated Backend Suite (`npm --prefix backend test`):** **28 / 28 passed** across 7 suites (`0` failed, `0` skipped).
- **ESLint (`npm run lint`):** Exit `0`.
- **Production Build (`npm run build`):** Exit `0` (`1,728` modules, largest JS chunk `389.13 kB` / `107.44 kB` gzip, zero chunk warnings).
- **Dependency Security Audits (`--omit=dev`):** Backend `0 vulnerabilities`, Frontend `0 vulnerabilities`.
- **Internal Link / Log Audit:** `0` broken `<Link to="...">` paths, `0` `console.log()` calls in `frontend/src/`, `0` secret hits in Markdown docs, `0` `.env` files on disk.
- **Deployment Status:** Blueprints ready (`render.yaml`, `frontend/vercel.json`) — **not yet deployed** to live cloud URLs.

---

## 6. Prioritized Improvement List & Known Limitations
1. **P1 — Cloud Deployment & Live E2E Verification:** Deploy Render + Vercel + Atlas, configure Stripe Test Mode webhook, rotate the Step 5 chat API key, seed admin, and run full credentialed Customer/Admin E2E tests.
2. **P1 — Submission Media:** Capture 17 genuine screenshots (`docs/screenshots/README.md`) and record the 2-minute demo video (`docs/demo-video-script.md`).
3. **P2 — Cross-Browser Visual QA:** Manually inspect `375px`, `430px`, `768px`, `1366px`, and `1920px` viewports in Chrome, Edge, and Firefox.
4. **P2 — Forgot Password & Profile Editing:** `ForgotPasswordPage.jsx` is a UI-only demo preview; `CustomerProfilePage.jsx` is read-only.
5. **P3 — Server-Side Table Search & Auth Hardening:** Add backend text search on `AdminCustomersPage` / `AdminSubscriptionsPage`, consider `HttpOnly` cookie sessions with CSRF, and add FX conversion for multi-currency totals.

---

## 7. Honest Project Scorecard (10-Point Scale)

| Category | Score | Reason & Evidence | Improvement Required |
| --- | --- | --- | --- |
| **UI/UX** | **8.0 / 10** | Cohesive dark SaaS design system, windowed pagination, loading/empty/error states, 10 CSS breakpoints verified | Live visual inspection across Chrome/Edge/Firefox & mobile viewports |
| **Functionality** | **8.5 / 10** | End-to-end code for auth, Stripe, invoices, activity, churn, AI, email, analytics, and CSV reports; zero mock data in portals | Real Forgot Password & editable Profile APIs |
| **Backend Architecture** | **9.0 / 10** | Clean separation (`app`/`server`/controllers/services/models/validators), fail-fast prod startup, graceful shutdown, overlap locks | Add Redis/distributed lock if scaling beyond 1 instance |
| **Database Design** | **9.0 / 10** | 8 normalized Mongoose schemas, unique/partial/sparse/compound indexes, historical churn snapshots, `StripeEvent` idempotency | Test aggregation latency on large real datasets |
| **Payment Integration** | **8.5 / 10** | Backend Price ID lookup, 7-day trial, `sk_live_*` block, raw-body webhooks, out-of-order guard, failed-event retry reclaim | Live Stripe Checkout + CLI/webhook replay verification |
| **AI Integration** | **8.5 / 10** | Secret-free context, strict JSON validation, fence stripping, 1 repair retry, 20s timeout, `429` handling, approval-gated emails | Live Gemini API test with rotated key |
| **Churn Prediction** | **9.5 / 10** | Exact deterministic rules (`0/25/30/40/95`), explicit `dataQuality` flags, verified live on Scenarios A–F + 6 automated tests | Optionally evaluate cron reliability on always-on host |
| **Security** | **8.5 / 10** | bcrypt, JWT + live DB reload, RBAC, Helmet, CORS, rate limits, `100kb` cap, HTML/URL escaping, CSV formula protection, `0` npm vulns | Move JWT to `HttpOnly` cookies; rotate Step 5 chat key |
| **Performance** | **8.0 / 10** | Chunk-split Vite build (`0` warnings), cursor-streamed CSVs, batched churn runs, windowed pagination | Benchmark live MongoDB Atlas API response times |
| **Documentation** | **9.5 / 10** | Comprehensive README, architecture/DB/API docs, Mermaid diagrams, viva 45 Q&A, technical guide, troubleshooting, demo script | Add real captured screenshots & live URLs after deployment |

---

## 8. Submission Material Checklist
- [x] GitHub repository pushed (`https://github.com/Harishkannan9698/subcription-plan-application.git`)
- [ ] Live application URL recorded (Vercel + Render)
- [x] README completed (`README.md`)
- [x] Architecture, DB, API docs (`docs/architecture.md`, `database-design.md`, `api-documentation.md`)
- [x] Technical explanation (`docs/technical-explanation.md`)
- [x] Viva questions — 45 Q&A (`docs/viva-questions.md`)
- [x] Demo troubleshooting guide (`docs/demo-troubleshooting.md`)
- [x] AI usage guide (`docs/ai-tools-and-usage.md`)
- [x] Automated test evidence (`28/28 passed`, `eslint 0`, `vite build 0`)
- [x] Two-minute demo video script (`docs/demo-video-script.md`)
- [ ] Demo video recorded
- [ ] Application screenshots captured (`docs/screenshots/README.md`)
- [ ] Final author details added to Section 28 of `README.md`

