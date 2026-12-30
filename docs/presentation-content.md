# SubscribeBox — 15-Slide Presentation Content

All technical facts, test counts, and limitations match the verified SubscribeBox repository.

---

### Slide 1: Title Slide
- **Title:** SubscribeBox
- **Subtitle:** AI-Powered Subscription Management Platform
- **Presenter / Team:** `<Your Name / Team Members>`
- **Roll Number / Course / Department:** `<Insert Academic Details>`
- **Institution / Year:** `<Insert Institution & Academic Year>`

### Slide 2: Problem Statement
- SaaS businesses struggle to coordinate plans, trials, billing, and invoices across separate tools.
- Customer retention suffers when teams discover disengagement or failed payments *after* cancellation.
- Manual churn identification is slow, inconsistent, and difficult to audit.

### Slide 3: Proposed Solution
- SubscribeBox unifies subscription billing, customer activity tracking, transparent churn scoring, and human-approved AI retention drafts into one full-stack platform with separate **Customer** and **Admin** portals.

### Slide 4: Project Objectives
1. Manage subscription plans, trials, upgrades, downgrades, cancellations, and resumptions cleanly.
2. Automate billing and invoice synchronization via verified Stripe Test Mode webhooks.
3. Track sanitized, deduplicated customer login and feature usage activity.
4. Identify churn risk transparently using deterministic backend rules (`0–95`).
5. Draft personalized Gemini AI retention recommendations requiring explicit admin approval before emailing.

### Slide 5: Technology Stack
- **Frontend:** React 19, Vite 6, React Router DOM 7, Axios, Lucide React, CSS3
- **Backend:** Node.js, Express 4, MongoDB Atlas, Mongoose 9
- **Security & Scheduling:** JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Helmet, CORS, `express-rate-limit`, `node-cron`
- **External Services:** Stripe SDK (Test Mode), Google Gemini API (`@google/genai`), Nodemailer (SMTP)
- **Testing & Hosting Config:** Built-in `node:test`, ESLint, Vercel (`frontend/vercel.json`), Render (`render.yaml`)

### Slide 6: System Architecture
- **Frontend (Vercel):** React SPA with route-level `React.lazy()` code splitting and Bearer JWT Axios client.
- **Backend (Render):** Express API with `X-Request-Id`, Helmet, CORS allowlist, raw-body Stripe webhook mount, rate limiting, and structured redacted logging.
- **Database (MongoDB Atlas):** 9 Mongoose collections (`User`, `Subscription`, `Invoice`, `StripeEvent`, `Activity`, `ChurnRisk`, `RetentionRecommendation`, `EmailLog`, `Notification`).
- **Integrations:** Stripe (billing source of truth), Gemini (drafting only), SMTP (email delivery).
*(See Mermaid diagrams in [project-architecture.md](project-architecture.md).)*

### Slide 7: Customer Module (`/customer/*`)
- Public signup (always `customer` role), login, and optional 3-step skippable onboarding (`PATCH /api/auth/onboarding`).
- Plans (`Starter $9/$90`, `Professional $19/$190`, `Enterprise $49/$490`) with 7-day free trial via Stripe Checkout (Test Mode).
- Trial countdown, contextual payment/cancel banners, cancel/resume/change plan controls, real invoice history & Stripe PDF links, activity timeline, Notification Center, and email preferences.

### Slide 8: Admin Module (`/admin/*`)
- Debounced Global Search across customers, emails, Stripe subscription IDs, and invoice numbers.
- Live Customers, Subscriptions, and Invoices tables with filters, pagination, and detail modals.
- Real backend analytics (MRR, ARR, churn rate, growth, currency-separated revenue, UTC date filters).
- Churn Monitoring, AI Retention review, Email audit logs, Notification Center, and 5 streaming CSV reports.

### Slide 9: Churn Prediction (Deterministic Rule-Based)
- **Why rule-based?** Transparent, repeatable, explainable — **Gemini never calculates churn scores**.
- Three scoring factors (range **`0–95`**):
  1. `NO_LOGIN_7_DAYS`: **`+30`** (marks `MISSING` if no login timestamp)
  2. `FALLING_USAGE`: **`+25`** (recent 7d meaningful usage `< 50%` of previous 7d; `INSUFFICIENT` if prior is `0`)
  3. `FAILED_PAYMENT`: **`+40`** (unresolved failed/overdue invoice or `past_due`, counted **at most once**)
- **Categories:** `LOW` (`0–29`), `MEDIUM` (`30–59`), `HIGH` (`60–95`).
- Eligible subscriptions: `trialing`, `active`, `past_due`.

### Slide 10: AI Retention Recommendation (Google Gemini)
- Builds a minimal, secret-free JSON context (`name`, plan, status, risk snapshot, usage counts, payment flags — excludes passwords, emails, tokens, Stripe IDs, card numbers).
- Gemini (`gemini-2.5-flash` default) returns strictly validated JSON (`recommendationType`, `suggestedStrategy`, `suggestedOffer`, `subject`, `generatedMessage`, `adminNextAction`).
- Fence stripping, max 1 repair retry, 20s timeout, `429` handling.
- **Human-in-the-loop:** Drafts save as `pending`; only explicitly `approved` drafts can be sent via SMTP.

### Slide 11: Payment and Invoice Workflow (Stripe Test Mode)
- Backend resolves authoritative Price IDs (never trusts frontend prices); `sk_live_*` keys are blocked.
- Checkout Session starts with `trial_period_days: 7`; frontend success redirect never marks payment succeeded alone.
- Signed raw-body webhooks verify HMAC signature, record `StripeEvent` for idempotency (reclaiming previously `failed` events safely), guard against out-of-order status regression, and sync `Subscription`, `Invoice`, and `Notification` documents.

### Slide 12: Security
- `bcryptjs` password hashing (`select: false`), JWT verification with live DB user reload, strict backend RBAC (`401`/`403`), ownership isolation on invoices & notifications.
- Helmet, `x-powered-by` disabled, CORS allowlist, rate limits (`25/15m` auth, `300/15m` API), `100kb` body cap, `X-Request-Id` redacted JSON logs.
- HTML escaping & `javascript:` URL blocking in emails, metadata stripping (max 1 KB), and CSV formula-injection neutralization.
- Secret hygiene: `.env` excluded from Git; Step 5 chat key flagged for rotation prior to deployment.

### Slide 13: Testing and Results (Verified Only)
- **Automated Backend Tests (`npm --prefix backend test`):** **`34 / 34 passed`** across `9` suites (`0` failed, `0` skipped, `23.6s`).
- **ESLint (`npm run lint`):** Exit **`0`**.
- **Vite Production Build (`npm run build`):** Exit **`0`** (`1,735` modules, main entry chunk `278.27 kB` / `83.61 kB` gzip).
- **Dependency Audits (`--omit=dev`):** Backend `0 vulnerabilities`, Frontend `0 vulnerabilities`.
- **Churn Scenarios A–F (Live Pure Function):** `0 / 30 / 25 / 40 / 95 / 0 (MISSING/INSUFFICIENT)`.
- **Limitations / Blocked:** Not yet live-deployed; live Atlas, Stripe Checkout, Gemini, SMTP, and cross-browser visual tests remain pending external credentials and manual capture.

### Slide 14: Future Enhancements
- Real Forgot Password token email flow & editable Customer Profile APIs.
- `HttpOnly` cookie sessions with rotating refresh tokens & server-side JWT revocation denylist.
- Multi-currency FX conversion & Redis distributed locks for multi-instance scaling.
- Additional payment gateways and Playwright/Cypress browser E2E CI automation.

### Slide 15: Conclusion
- SubscribeBox delivers a complete, well-tested SaaS architecture spanning authentication, Stripe Test Mode billing, webhook synchronization, activity analytics, explainable churn scoring, human-approved Gemini drafting, email auditing, monitoring, and safe CSV reporting.
- **Current Status:** Ready for staging deployment, live E2E verification, screenshots, and demo recording.

