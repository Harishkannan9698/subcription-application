# SubscribeBox — Final Knowledge Transfer Report

---

## 1. Documentation Coverage Summary
- **Files Inspected:** Root configs (`package.json`, `.gitignore`, `render.yaml`), `frontend/src/` (`main.jsx`, `App.jsx`, `services/api.js`, contexts, hooks, layouts, pages, components), `backend/` (`server.js`, `app.js`, configs, middleware, all 9 models, routes, controllers, services, jobs, scripts, tests).
- **Guides Created (Step 21):**
  1. [codebase-learning-guide.md](codebase-learning-guide.md) — complete file map & blast-radius table
  2. [frontend-learning-guide.md](frontend-learning-guide.md) — React, Vite, lazy routing, AuthContext, Axios, hooks
  3. [backend-learning-guide.md](backend-learning-guide.md) — startup, middleware order, full request lifecycle
  4. [database-learning-guide.md](database-learning-guide.md) — all **9 actual** Mongoose models (incl. `Notification`)
  5. [business-logic-learning-guide.md](business-logic-learning-guide.md) — Stripe, invoices, activity, churn, Gemini + edge cases
  6. [api-learning-guide.md](api-learning-guide.md) — every endpoint paired with controller, service, role & curl examples
  7. [debugging-guide.md](debugging-guide.md) — 12 common failure scenarios & safe fixes
  8. [developer-practice-tasks.md](developer-practice-tasks.md) — 15 hands-on exercises (not auto-implemented)
  9. [run-project-independently.md](run-project-independently.md) — exact `package.json` commands & setup steps

*Note: Training completion belongs to the project owner — this report does not claim the owner has already studied or completed the 15 exercises.*

## 2. Areas Requiring Further Hands-On Study
- Reading live Stripe webhook payloads and CLI replay (`stripe listen`).
- Tracing MongoDB aggregation pipelines in [analyticsService.js](../backend/services/analyticsService.js) and [activityService.js](../backend/services/activityService.js).
- Practicing browser DevTools debugging (Network headers, `401`/`403`, `X-Request-Id`, React lazy chunk loading).
- Completing the 15 exercises in [developer-practice-tasks.md](developer-practice-tasks.md).

## 3. What the Project Owner Should Be Able to Explain
1. **Why this project was developed:** To unify SaaS billing, activity tracking, explainable churn risk detection, and human-approved AI retention outreach.
2. **How the application works:** React SPA (`Customer` & `Admin` portals) → Express REST API → MongoDB Atlas + Stripe webhooks + Gemini drafting + SMTP email.
3. **Why this technology stack was selected:** Single language (JavaScript), fast Vite builds, clean Express middleware, flexible Mongoose schemas, Stripe-hosted PCI safety, and structured Gemini output.
4. **How frontend and backend communicate:** Centralized Axios instance (`api.js`) with `VITE_API_BASE_URL`, Bearer JWT interceptor, and automatic `401` cleanup.
5. **How authentication works:** `bcryptjs` hashed passwords, signed JWTs verified with live DB user reload, strict backend RBAC (`401`/`403`), and manual `createAdmin.js`.
6. **How Stripe handles payments:** Authoritative backend Price IDs, 7-day trial Checkout Sessions, raw-body signed webhooks, `StripeEvent` idempotency, and out-of-order invoice guards.
7. **How churn risk is calculated:** Deterministic rules only — `+30` no login (7d), `+25` usage `< 50%`, `+40` unresolved failed payment (once) = max `95`, with explicit `MISSING`/`INSUFFICIENT` flags.
8. **How Gemini is used:** Generates validated JSON retention drafts from minimal, secret-free context — never changes churn scores, never sends emails without explicit admin approval.
9. **How customer data is stored:** 9 normalized Mongoose models with unique/partial/sparse/compound indexes and `select: false` password hashes.
10. **How the project is deployed:** Vercel (`frontend/`, SPA rewrites in `vercel.json`) + Render (`backend/`, `render.yaml`, `/api/health/ready`) + MongoDB Atlas (`MONGODB_URI`).

