# 1. SubscribeBox — AI-Powered Subscription Management Platform

**Subscriptions made simple. Growth made smarter.**

SubscribeBox is a full-stack SaaS subscription management platform built with React, Vite, Node.js, Express, MongoDB Atlas, Stripe (Test Mode), Nodemailer, and Google Gemini AI.

> **Status:** Codebase, automated backend tests (`28/28 passed`), ESLint, Vite production build, deployment blueprints, and documentation are complete (**Deployment ready**). Live cloud deployment, screenshot capture, and demo video recording are pending external credentials and manual actions.

---

## 2. Project Overview

SubscribeBox provides two role-separated web portals:
- **Customer Portal (`/customer/*`):** Manage subscription plans, start 7-day free trials through Stripe Checkout (Test Mode), inspect invoices and Stripe-hosted PDFs, track account activity, and manage notification preferences.
- **Admin Console (`/admin/*`):** Monitor live MRR, ARR, churn rate, customers, subscriptions, and synchronized invoices; score customer churn risk transparently; generate and approve Gemini AI retention drafts before sending emails; inspect SMTP audit logs; and export streaming formula-safe CSV reports.

---

## 3. Problem Statement

Growing SaaS applications often rely on disconnected spreadsheets, billing dashboards, and manual support workflows. This makes it difficult to:
- Keep subscription statuses and invoices synchronized accurately with payment events.
- Detect early disengagement or unresolved payment failures before customers cancel.
- Respond consistently with personalized retention outreach without risking unreviewed AI messages.
- Produce accurate, currency-safe revenue analytics and spreadsheet-safe exports.

---

## 4. Proposed Solution

SubscribeBox unifies the full subscription lifecycle in one web application:
1. **Authoritative Backend Pricing & Stripe Webhooks:** Prices and trial lengths live exclusively on the backend; Stripe webhooks verify and sync state idempotently.
2. **Explainable Churn Detection:** A deterministic rule-based engine (`0–95`) evaluates login recency, falling usage, and unresolved failed payments while explicitly flagging missing/insufficient data.
3. **Human-in-the-Loop AI Retention:** Google Gemini drafts personalized strategies and email copy from a minimal, secret-free customer context. Every draft requires explicit admin approval before SMTP dispatch.
4. **Live Analytics & Safe Reporting:** All KPIs run through MongoDB aggregations grouped by currency and UTC dates; CSV reports stream via cursors with formula-injection protection.

---

## 5. Key Features

- **Public Website:** Landing page, live plan catalog pricing page with monthly/yearly toggle, and 404 handling.
- **Authentication & RBAC:** Registration (`customer` role enforced), login, `bcryptjs` hashing, Bearer JWTs with live DB reload, manual admin seed script, protected React routes.
- **Subscription Lifecycle (Stripe Test Mode):** Starter (`\$9`/`\$90`), Professional (`\$19`/`\$190`, Recommended), Enterprise (`\$49`/`\$490`), 7-day free trial, plan changes, scheduled cancellation, resumption, and raw-body idempotent webhooks (including retry reclamation of previously failed events).
- **Billing & Invoices:** Customer billing history, ownership-verified invoice details & Stripe PDF URLs, admin all-customer invoice management, currency-grouped billing summaries.
- **Customer Activity Tracking:** Server-side login/billing/subscription events and deduplicated frontend feature-usage tracking (`eventId`), sanitized metadata (max 1 KB), and UTC daily unique-customer aggregations.
- **Rule-Based Churn Monitoring:** Transparent scoring (`0–95`), `LOW` / `MEDIUM` / `HIGH` categories, historical snapshots, explicit `dataQuality` flags, manual run endpoint, and optional nightly `node-cron` job.
- **Gemini AI Retention Recommendations:** Structured JSON generation, fence stripping, single malformed-JSON repair retry, 20s timeout, `429` handling, review/edit/approve/reject workflow, and approval-gated email sending.
- **Email Notification System:** Nodemailer SMTP integration, 7 HTML-escaped templates, `EmailLog` audit trail, duplicate prevention via `idempotencyKey`, and failed-email retry.
- **Analytics & Revenue Dashboard:** Real backend MRR, ARR, churn rate, per-currency revenue growth, customer/subscription/churn charts, UTC date filters (`7d`, `30d`, `90d`, `12m`, custom).
- **Reports & CSV Export:** 5 admin reports (Customers, Subscriptions, Revenue, Churn, Activity) with paginated previews and cursor-streamed UTF-8 CSV downloads (`max 5,000` rows, RFC-4180, formula-injection protected).

---

## 6. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 6, JavaScript (ES Modules), React Router DOM 7, Axios, Lucide React, CSS3 |
| **Backend** | Node.js (v24+ tested), Express 4, MongoDB Atlas, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `express-validator`, `dotenv`, `cors`, `helmet`, `morgan`, `express-rate-limit`, `node-cron` |
| **Integrations** | Stripe Node SDK (Test Mode), Google Gemini (`@google/genai`), Nodemailer (SMTP) |
| **Testing & Tooling** | Node built-in `node:test`, ESLint, concurrently, nodemon |
| **Deployment Config** | Vercel (`frontend/vercel.json`), Render (`render.yaml`), MongoDB Atlas |

---

## 7. System Architecture

SubscribeBox separates its React SPA frontend, Express REST API backend, MongoDB Atlas data layer, and external services (Stripe, Gemini, SMTP). Full diagrams and flows (Auth, Stripe webhooks, Churn scoring, Gemini approval, and CSV streaming) are documented in:
- **[docs/architecture.md](docs/architecture.md)**

---

## 8. Project Folder Structure

```text
SubscribeBox/
├── backend/
│   ├── config/          # env.js, db.js, plans.js, stripe.js, gemini.js, email.js
│   ├── controllers/     # auth, subscription, stripeWebhook, invoice, activity, churn, retention, email, analytics, report
│   ├── jobs/            # churnScoringJob.js (node-cron + overlap lock)
│   ├── middleware/      # auth, role, rateLimit, activityTracking, notFound, error
│   ├── models/          # User, Subscription, Invoice, StripeEvent, Activity, ChurnRisk, RetentionRecommendation, EmailLog
│   ├── routes/          # Express routers for public, customer, webhook, and admin APIs
│   ├── scripts/         # createAdmin.js (manual admin bootstrap)
│   ├── services/        # stripeSync, activity, churnScoring, customerContext, geminiRetention, email, analytics, report
│   ├── templates/emails/# baseTemplate + 6 HTML-escaped transactional/retention templates
│   ├── tests/           # node:test automated suites (28 tests across 7 suites)
│   ├── utils/           # tokenUtils, activityConstants, churnConstants, analyticsHelpers, csvGenerator
│   ├── validators/      # authValidators, subscriptionValidators
│   ├── app.js           # Express configuration & middleware ordering
│   ├── server.js        # Env check, DB connect, HTTP listen, graceful shutdown
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/  # common, navigation, dashboard, invoices, reports, tables, ui
│   │   ├── context/     # AuthContext, ToastContext
│   │   ├── data/        # mockPlans.js (marketing preview only) + unused legacy mock files
│   │   ├── hooks/       # useAuth, useToast, useActivityTracking, useAnalytics, useReports
│   │   ├── layouts/     # PublicLayout, AuthLayout, CustomerLayout, AdminLayout
│   │   ├── pages/       # public/, auth/, customer/, admin/
│   │   ├── services/    # api.js + feature Axios wrappers
│   │   ├── styles/      # variables, global, components, layouts, pages
│   │   └── utils/       # formatters.js
│   ├── vercel.json      # SPA rewrites & security headers
│   ├── vite.config.js   # Manual chunk splitting
│   └── .env.example
├── docs/                # architecture, database-design, api-documentation, demo script, presentation, AI usage, checklist, screenshots/
├── render.yaml          # Render Web Service blueprint
├── .gitignore
├── package.json         # Root scripts (concurrently)
└── README.md
```

---

## 9. Application Screenshots

No fake or generated screenshots are included. Automated browser screenshot capture is unavailable in this environment, so genuine screenshots must be captured manually after starting the app with clean test data.
- Follow the 17-item checklist in **[docs/screenshots/README.md](docs/screenshots/README.md)** and store PNGs in `docs/screenshots/`.

---

## 10. Customer Workflow

1. Browse `/` and `/pricing` (Starter, Professional, Enterprise; Monthly/Yearly toggle).
2. Register at `/register` (always creates `role: "customer"`) or log in at `/login`.
3. Choose a plan and start a 7-day free trial via Stripe Checkout (Test Mode).
4. Return to `/customer/subscription/success` (waits for webhook-synced MongoDB status — never trusts redirect query params alone).
5. Manage subscription at `/customer/subscription` (change plan, schedule cancel, resume).
6. Review billing history, invoice details, and Stripe PDF links at `/customer/billing`.
7. View live account details (`/customer/profile`), recent activity (`/customer`), and notification preferences (`/customer/settings`).

---

## 11. Admin Workflow

1. Bootstrap an admin manually with `npm --prefix backend run seed:admin` and sign in at `/login`.
2. Review live business KPIs, charts, and UTC date filters on `/admin`.
3. Inspect live MongoDB customer accounts (`/admin/customers`), subscriptions (`/admin/subscriptions`), and all-customer invoices (`/admin/invoices`).
4. Monitor churn risk scores and trigger manual assessments on `/admin/churn`.
5. Generate Gemini retention drafts, edit/approve/reject them, and send **only approved** drafts on `/admin/retention`.
6. Audit SMTP delivery status and retry failed emails on `/admin/emails`.
7. Filter, preview, and download streaming CSV reports on `/admin/reports`.

---

## 12. AI Churn Prediction Methodology

Churn risk scoring is **100% deterministic rule-based logic** implemented in `backend/services/churnScoringService.js` (Gemini never calculates or modifies scores):

| Rule | Condition | Points | Missing / Insufficient Data Handling |
| --- | --- | --- | --- |
| `NO_LOGIN_7_DAYS` | No successful login in `>= 7` days | `+30` | Marks `loginData: "MISSING"` (adds `0`, not treated as healthy) |
| `FALLING_USAGE` | Recent 7d meaningful usage `< 50%` of previous 7d | `+25` | Zero prior usage marks `usageData: "INSUFFICIENT"` (adds `0`) |
| `FAILED_PAYMENT` | Confirmed unresolved failed/overdue invoice (`open`/`uncollectible`) or `past_due` | `+40` | Counted at most once; `0` finalized invoices marks `paymentData: "INSUFFICIENT"` |

- **Score Range:** `0–95` → **LOW** (`0–29`), **MEDIUM** (`30–59`), **HIGH** (`60–95`).
- **Eligible Subscriptions:** `trialing`, `active`, `past_due`.

---

## 13. AI Retention Recommendation System

Implemented with `@google/genai` (`gemini-2.5-flash` default) strictly on the backend:
- Receives a PII-minimized, secret-free JSON context (excludes passwords, emails, tokens, Stripe IDs, and card details).
- Returns validated structured JSON (`recommendationType`, `suggestedStrategy`, `reason`, `suggestedOffer`, `subject`, `generatedMessage`, `adminNextAction`).
- Applies markdown fence stripping, 1 malformed-JSON repair retry, 20s timeout, and `429` handling.
- Saves drafts as `pending` — explicit admin approval is mandatory before sending via SMTP.
- Full details: **[docs/ai-tools-and-usage.md](docs/ai-tools-and-usage.md)**.

---

## 14. Database Design

SubscribeBox uses 8 Mongoose models: `User`, `Subscription`, `Invoice`, `StripeEvent`, `Activity`, `ChurnRisk`, `RetentionRecommendation`, and `EmailLog`.
- Full field specifications, relationships, indexes, and Mermaid ER diagram: **[docs/database-design.md](docs/database-design.md)**.

---

## 15. API Documentation

All implemented REST endpoints (Health, Auth, Subscriptions, Webhooks, Invoices, Activity, Churn, AI Retention, Email Logs, Analytics, Reports & CSV Exports) with request/response shapes and error codes:
- **[docs/api-documentation.md](docs/api-documentation.md)**

---

## 16. Installation Instructions

**Prerequisites:** Node.js `v20+` (`v24.17.0` tested), npm, and a MongoDB Atlas database (plus optional Stripe Test Mode, Gemini API, and SMTP sandbox credentials).

```bash
git clone <your-github-repo-url>
cd SubscribeBox

npm install
npm run install:all
```

---

## 17. Environment Variables

Copy templates before running (never commit `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

- **Backend ([backend/.env.example](backend/.env.example)):** `PORT`, `NODE_ENV`, `MONGODB_URI` (`MONGO_URI` alias supported), `FRONTEND_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, 6 `STRIPE_*_PRICE_ID` vars, `ENABLE_CHURN_CRON`, `CHURN_CRON_SCHEDULE`, `CHURN_CRON_TIMEZONE`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM_NAME`, `EMAIL_FROM_ADDRESS`.
- **Frontend ([frontend/.env.example](frontend/.env.example)):** `VITE_API_BASE_URL`, `VITE_STRIPE_PUBLISHABLE_KEY`.

> **Security:** Never place `MONGODB_URI`, `JWT_SECRET`, `STRIPE_SECRET_KEY`, `GEMINI_API_KEY`, `SMTP_PASSWORD`, or `ADMIN_PASSWORD` in frontend `VITE_*` variables.

---

## 18. Local Development Setup

```bash
# Run backend (port 5000) and frontend (port 5173) together
npm run dev

# Or run individually
npm run server
npm run client

# Manually create an admin account (reads ADMIN_* from backend/.env)
npm --prefix backend run seed:admin
```

Local URLs: Frontend `http://localhost:5173` · Backend `http://localhost:5000` · Health `http://localhost:5000/api/health`.

---

## 19. Stripe Test Mode Setup

1. Enable **Test mode** in Stripe Dashboard.
2. Create 3 products with 6 recurring USD prices:
   - Starter: `\$9/month`, `\$90/year`
   - Professional: `\$19/month`, `\$190/year`
   - Enterprise: `\$49/month`, `\$490/year`
3. Put `sk_test_...` and all 6 `price_...` IDs in `backend/.env` and `pk_test_...` in `frontend/.env`. (`sk_live_*` is explicitly rejected by code.)
4. For local webhook forwarding with Stripe CLI:
   ```bash
   stripe listen --forward-to http://localhost:5000/api/stripe/webhook
   ```
   Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`. *(Alias `/api/webhooks/stripe` is also supported.)*
5. Test cards (any future expiry & 3-digit CVC): Success `4242 4242 4242 4242`, Declined `4000 0000 0000 0002`, 3DS `4000 0000 0000 3155`.

---

## 20. Gemini API Setup

1. Create an API key in Google AI Studio.
2. Set in `backend/.env`:
   ```env
   GEMINI_API_KEY=your_rotated_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Never commit or expose this key in client-side code.

---

## 21. SMTP Configuration

Configure an SMTP provider (e.g., Mailtrap, Ethereal, or Gmail with **2-Step Verification + App Password** — never your normal Gmail password):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_16_char_app_password
EMAIL_FROM_NAME=SubscribeBox
EMAIL_FROM_ADDRESS=your_email@gmail.com
```

*Note:* `deliveryStatus: "sent"` indicates the SMTP server **accepted** the message, not guaranteed inbox delivery.

---

## 22. Deployment Instructions

- **MongoDB Atlas:** Create a cluster with a least-privilege `readWrite` user and copy `MONGODB_URI`.
- **Backend (Render):** Use **[render.yaml](render.yaml)** (`rootDir: backend`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`). Set all `sync: false` secrets in Render dashboard. Leave `ENABLE_CHURN_CRON=false` on sleeping tiers and trigger `POST /api/admin/churn/run-assessment` via an external scheduler if needed. Run `npm --prefix backend run seed:admin` once against Atlas.
- **Frontend (Vercel):** Import repo with Root Directory `frontend`. **[frontend/vercel.json](frontend/vercel.json)** provides SPA rewrites and security headers. Set `VITE_API_BASE_URL=https://<your-render-domain>/api` and `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...`. Add the Vercel origin to `FRONTEND_URL` on Render.
- **Stripe Webhook (Production):** Add `https://<your-render-domain>/api/stripe/webhook` in Stripe Dashboard (Test mode) for checkout, subscription, and invoice events, then save the signing secret as `STRIPE_WEBHOOK_SECRET`.

---

## 23. Testing Instructions

```bash
# Automated backend test suite (Node built-in node:test — 28 tests across 7 suites)
npm --prefix backend test

# Frontend lint & production build
npm run lint
npm run build

# Dependency security audits
npm --prefix backend audit --omit=dev
npm --prefix frontend audit --omit=dev
```

**Latest Verified Local Results (Step 13):**
- `npm --prefix backend test`: **28 / 28 passed** (`0` failed, `0` skipped)
- `npm run lint`: exit `0`
- `npm run build`: exit `0` (`1,728` modules, largest JS chunk `389.13 kB` / `107.44 kB` gzip)
- Production dependency audits: **0 vulnerabilities** (backend & frontend)
- *(Live E2E tests against Atlas, Stripe, Gemini, SMTP, and cross-browser visual QA require your own credentials and manual verification.)*

---

## 24. Security Considerations

- Password hashing via `bcryptjs`; password field marked `select: false` and omitted from `toSafeObject()`.
- Server-verified JWTs with live DB user reload; strict RBAC on all `/api/admin/*` and `/api/customer` routes.
- `trust proxy`, `helmet()`, `x-powered-by` disabled, multi-origin CORS allowlist, `100kb` body cap, `authRateLimiter` (`25/15m`), `apiRateLimiter` (`300/15m`), and stack traces omitted in production.
- Stripe webhooks use `express.raw` before `express.json()` and reject invalid signatures with `400`.
- Activity metadata sanitized (max 1 KB); email templates escape HTML and block `javascript:` URLs; CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Known Trade-off:** Bearer JWTs are stored in `localStorage` for student-project clarity (`HttpOnly` cookies + CSRF protection are recommended for higher-security production apps).

---

## 25. Limitations

- Not yet deployed to live Vercel/Render/Atlas URLs.
- `ForgotPasswordPage.jsx` is a UI-only demo preview (no reset-token email endpoint).
- `CustomerProfilePage.jsx` is read-only (no self-service profile edit endpoint).
- `AdminCustomersPage.jsx` and `AdminSubscriptionsPage.jsx` filter search text within the currently loaded server page (plan/status filters run server-side).
- Stateless JWT logout relies on client token removal (no server-side revocation denylist yet).
- No live browser visual screenshots or demo video captured yet.
- Revenue growth & analytics never mix currencies; automated FX conversion is not implemented.

---

## 26. Future Enhancements

- Forgot-password & email verification token flows.
- Editable customer profile and server-side text search on all admin tables.
- `HttpOnly`, `Secure`, `SameSite` cookie sessions with refresh-token rotation.
- Multi-currency FX conversion for unified revenue totals.
- Automated Playwright/Cypress browser E2E testing in CI.

---

## 27. AI Tools Used

Full breakdown of AI-assisted development vs. in-application Gemini AI vs. deterministic backend rules:
- **[docs/ai-tools-and-usage.md](docs/ai-tools-and-usage.md)**

Additional project materials:
- **[docs/user-guide.md](docs/user-guide.md)** (customer onboarding, trial countdown, billing & notifications)
- **[docs/admin-guide.md](docs/admin-guide.md)** (global search, analytics, churn, AI retention & reports)
- **[docs/accessibility.md](docs/accessibility.md)** (WCAG 2.2 AA practical review)
- **[docs/performance-optimizations.md](docs/performance-optimizations.md)** (code splitting, debouncing, streaming & indexes)
- **[docs/technical-explanation.md](docs/technical-explanation.md)** (simple guide to every module)
- **[docs/viva-questions.md](docs/viva-questions.md)** (45 evaluation Q&A)
- **[docs/demo-troubleshooting.md](docs/demo-troubleshooting.md)** (10 demo failure scenarios)
- **[docs/final-submission-report.md](docs/final-submission-report.md)** (scorecard & submission status)
- **[docs/demo-video-script.md](docs/demo-video-script.md)** (2-minute demo script)
- **[docs/project-presentation.md](docs/project-presentation.md)** (16-slide presentation notes)
- **[docs/submission-checklist.md](docs/submission-checklist.md)** (final submission checklist)

---

## 28. Author and Credits

- **Project:** SubscribeBox — AI-Powered Subscription Management Platform
- **Author:** Repository owner / project student *(add your name, roll number, and academic/contact details before submission)*
- **Built with:** React, Vite, Express, MongoDB Atlas, Mongoose, Stripe, Google Gemini (`@google/genai`), Nodemailer, Lucide Icons
