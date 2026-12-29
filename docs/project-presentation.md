# SubscribeBox — Project Presentation Content

Structured slide-by-slide notes for an academic or technical viva/presentation.

---

### Slide 1: Project Introduction
- **Title:** SubscribeBox — AI-Powered Subscription Management Platform
- **Type:** Full-stack SaaS web application
- **Goal:** Simplify recurring billing, customer activity tracking, rule-based churn risk detection, and human-approved AI retention outreach.

### Slide 2: Problem Statement
- SaaS businesses juggle multiple tools for billing, trials, invoices, usage tracking, and customer retention.
- Administrators often discover churn *after* a customer cancels or a payment fails.
- Sending unreviewed automated emails risks misleading offers or poor customer experience.

### Slide 3: Existing System Limitations
- Manual spreadsheets lack real-time Stripe synchronization and auditability.
- Black-box AI churn predictions are hard for small teams to explain or trust.
- Mixed-currency invoice totals and unescaped CSV exports create reporting and security errors.

### Slide 4: Proposed System
- Unified platform with separate **Customer Portal** (`/customer/*`) and **Admin Console** (`/admin/*`).
- Stripe Test Mode handles trials, checkouts, plan changes, and verified webhooks.
- Transparent **rule-based churn engine** (`0–95`) paired with **Gemini AI draft recommendations** reviewed by an admin before SMTP delivery.

### Slide 5: Objectives
1. Implement secure JWT authentication and role-based access control (`customer` / `admin`).
2. Synchronize Stripe Test Mode subscriptions and invoices via idempotent webhooks.
3. Track sanitized, deduplicated customer activity events.
4. Compute explainable churn risk scores and preserve historical assessments.
5. Generate structured, PII-minimized Gemini retention drafts requiring explicit admin approval.
6. Deliver real backend analytics and formula-safe streaming CSV reports.

### Slide 6: Technology Stack
- **Frontend:** React 19, Vite 6, React Router DOM 7, Axios, Lucide React, CSS3 (design tokens)
- **Backend:** Node.js, Express 4, MongoDB Atlas, Mongoose 9, bcryptjs, jsonwebtoken, express-validator, Helmet, CORS, express-rate-limit, Morgan, node-cron
- **Integrations:** Stripe SDK (Test Mode), Google Gemini (`@google/genai`), Nodemailer (SMTP)
- **Testing & Hosting Prep:** Node built-in `node:test`, ESLint, Vercel (`frontend/vercel.json`), Render (`render.yaml`)

### Slide 7: Architecture Overview
*(Reference the Mermaid diagrams in [architecture.md](architecture.md).)*
- React SPA communicates over HTTPS Bearer JWT with the Express API.
- Stripe sends raw-body signed webhooks directly to `/api/stripe/webhook` before `express.json()`.
- Express services coordinate MongoDB Atlas, Stripe, Gemini, and SMTP.

### Slide 8: Main Modules
1. Public Marketing & Pricing (`/`, `/pricing`)
2. Auth & RBAC (`/login`, `/register`, `createAdmin.js`)
3. Customer Portal (Overview, Subscription, Billing/Invoices, Profile, Settings)
4. Admin Console (Analytics Overview, Customers, Subscriptions, Invoices, Churn, AI Retention, Emails, Reports)

### Slide 9: AI Churn Scoring Methodology (Deterministic Rules)
- **NOT calculated by Gemini** — calculated on the backend in `churnScoringService.js`:
  - `NO_LOGIN_7_DAYS`: **+30** (marks `MISSING` if no login history — never treats missing data as healthy)
  - `FALLING_USAGE`: **+25** (recent 7d meaningful usage `< 50%` of previous 7d; marks `INSUFFICIENT` if prior usage is 0)
  - `FAILED_PAYMENT`: **+40** (unresolved failed/overdue invoice or `past_due`, counted at most once)
- **Total Range:** `0–95` → **LOW** (`0–29`), **MEDIUM** (`30–59`), **HIGH** (`60–95`).
- **Eligibility:** `trialing`, `active`, and `past_due` subscriptions only.

### Slide 10: Gemini AI Retention Functionality
- Reads a minimal, secret-free context (`name`, plan, status, risk snapshot, usage counts, payment flags — excludes passwords, emails, tokens, card details).
- Returns strictly validated JSON (`recommendationType`, `suggestedStrategy`, `suggestedOffer`, `subject`, `generatedMessage`, `adminNextAction`).
- Handles markdown fences, 1 malformed-JSON repair retry, 20s timeout, and `429` rate limits.
- **Human-in-the-loop:** Drafts save as `pending`; only explicitly `approved` drafts can be sent by email.

### Slide 11: Payment Integration (Stripe Test Mode)
- 3 authoritative backend plans: Starter (`$9`/`$90`), Professional (`$19`/`$190`, Recommended), Enterprise (`$49`/`$490`), 7-day trial.
- Rejects `sk_live_*` keys to guarantee test-mode safety during verification.
- Webhook idempotency via `StripeEvent`; retries of previously `failed` events are reclaimed safely.
- Out-of-order protection stops terminal invoice statuses (`paid`, `void`, `uncollectible`) from regressing.

### Slide 12: Security Measures
- `bcryptjs` password hashing, `select: false`, JWT verification with live DB user reload.
- Strict backend RBAC on all `/api/admin/*` and `/api/customer` routes.
- Helmet, `x-powered-by` disabled, `trust proxy`, multi-origin CORS, rate limiting (`25/15m` auth, `300/15m` API), `100kb` body cap, no stack traces in production.
- HTML-escaped email templates, `javascript:` URL blocking, metadata sanitization, and spreadsheet formula-injection neutralization on CSV exports.

### Slide 13: Testing Strategy
- Built-in `node:test` automated suite (`npm --prefix backend test`) covering churn rules, analytics math, CSV security, Gemini JSON validation/repair/rate-limit handling, email template escaping, password hashing, RBAC, error mapping, and live HTTP production security checks.
- Frontend verification via ESLint (`npm run lint`) and Vite production build (`npm run build`).

### Slide 14: Verified Test Evidence (Step 13)
- **Backend Automated Tests:** **28 / 28 passed** across 7 suites (`0` failed).
- **ESLint:** Exit `0` (no errors).
- **Vite Production Build:** Exit `0` (`1,728` modules, largest JS chunk `389.13 kB` / `107.44 kB` gzip, zero chunk warnings).
- **Dependency Audits (`--omit=dev`):** Backend `0 vulnerabilities`, Frontend `0 vulnerabilities`.
- *(Live cloud E2E tests against Atlas/Stripe/Gemini/SMTP and live browser visual checks remain pending user credential setup.)*

### Slide 15: Future Scope
- Real forgot-password token email workflow (`POST /api/auth/forgot-password`).
- Editable customer profile fields and server-side search on Admin Customers/Subscriptions tables.
- Optional `HttpOnly` cookie session storage + server-side JWT revocation denylist.
- Multi-currency conversion rates for consolidated global revenue reporting.
- Automated Playwright/Cypress browser E2E testing in CI.

### Slide 16: Conclusion
- SubscribeBox demonstrates a complete, cleanly architected SaaS lifecycle: authentication, Stripe billing, webhooks, activity analytics, explainable churn scoring, safe AI assistance, email auditing, and streaming reports.
- Ready for deployment to Vercel, Render, and MongoDB Atlas once external environment secrets are configured.

