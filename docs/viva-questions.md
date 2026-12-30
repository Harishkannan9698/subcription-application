# SubscribeBox — Viva & Evaluation Questions (45 Q&A)

Concise, technically accurate answers aligned strictly with the SubscribeBox codebase.

---

## A. Project Fundamentals

**1. What is SubscribeBox?**  
A full-stack AI-powered SaaS subscription management platform for managing plans, 7-day trials, Stripe Test Mode billing, invoices, activity tracking, deterministic churn scoring, Gemini retention drafts, email logs, analytics, and CSV reports.

**2. Who are the two main user roles?**  
`customer` (manages their own subscription, invoices, and preferences) and `admin` (monitors business KPIs, customers, churn risk, AI drafts, emails, and reports).

**3. What problem does SubscribeBox solve?**  
It unifies fragmented SaaS billing, engagement tracking, churn detection, and human-approved retention outreach in one platform while avoiding black-box AI scoring and unverified payment state.

**4. Are all features backed by real MongoDB data?**  
Yes for all customer and admin portals. Only the public landing page marketing cards (`mockPlans.js` — labeled pricing preview & placeholder testimonials) and the explicitly labeled `ForgotPasswordPage.jsx` UI demo use non-DB data.

---

## B. Frontend Architecture

**5. Why did you choose React 19 with Vite?**  
Component reusability for dashboards/tables/modals, fast HMR during development, and optimized production chunk splitting (`icons`, `vendor`, `http`).

**6. How does routing work across public, customer, and admin pages?**  
React Router DOM v7 in `App.jsx` groups routes under `PublicLayout`, `AuthLayout`, `CustomerLayout`, and `AdminLayout`.

**7. How do `ProtectedRoute` and `RoleBasedRoute` differ?**  
`ProtectedRoute` blocks unauthenticated users (redirecting to `/login`). `RoleBasedRoute` ensures only allowed roles enter `/customer/*` or `/admin/*`.

**8. Why is `vercel.json` needed for a React SPA?**  
Without rewriting `/(.*) -> /index.html`, refreshing a nested client route like `/admin/reports` on Vercel would return HTTP `404`.

**9. How does Axios handle expired sessions?**  
A response interceptor in `frontend/src/services/api.js` catches `401` errors on protected requests, removes the stored token, and triggers `AuthContext` to clear state cleanly.

---

## C. Backend Architecture

**10. Why separate `app.js` from `server.js`?**  
`app.js` configures Express middleware and routes cleanly without opening a network port — making it directly testable in automated tests — while `server.js` handles env validation, MongoDB connection, `app.listen`, cron startup, and graceful shutdown.

**11. What happens when `NODE_ENV=production` and `MONGODB_URI` is missing?**  
`server.js` prints secret-free config errors and exits immediately with code `1` (fail-fast), preventing a broken production server from running.

**12. How does `GET /api/health` behave when MongoDB is disconnected?**  
It returns HTTP **`503`** with `database: "disconnected"` (or current state) — never falsely reporting healthy.

**13. Why is `app.set('trust proxy', 1)` enabled?**  
Render and similar cloud platforms sit behind a reverse proxy. Setting `trust proxy` lets Express and `express-rate-limit` identify the real client IP accurately.

**14. What does `errorMiddleware.js` hide in production?**  
When `NODE_ENV=production`, stack traces and raw `5xx` internal error messages are omitted from JSON responses; clients see only safe status codes and messages.

---

## D. Database (MongoDB & Mongoose)

**15. How many Mongoose models exist in SubscribeBox?**  
Eight: `User`, `Subscription`, `Invoice`, `StripeEvent`, `Activity`, `ChurnRisk`, `RetentionRecommendation`, and `EmailLog`.

**16. Why use a partial unique index on `ChurnRisk` (`{ user: 1, isLatest: 1 }`)?**  
It guarantees each customer has **at most one** `isLatest: true` assessment while keeping unlimited historical snapshots (`isLatest: false`) for trend reporting.

**17. Why does `Activity` have a sparse unique index on `{ user: 1, eventId: 1 }`?**  
It prevents duplicate client tracking calls (e.g., React Strict Mode double-effects or network retries) when an `eventId` is supplied, while allowing server-side events without an `eventId`.

**18. Why does `Subscription` store `stripeSubscriptionId` as unique?**  
To prevent duplicate MongoDB subscription documents when webhooks retry or arrive multiple times.

---

## E. Authentication & Security

**19. How does JWT authentication work?**  
After verifying bcrypt credentials at login, the server signs a short-lived Bearer JWT (`sub`, `role`) with `JWT_SECRET`. Protected requests verify the signature/expiry and reload the live `User` document from MongoDB.

**20. How do you prevent a user from registering as an `admin`?**  
`POST /api/auth/register` ignores any `role` or `isActive` sent in the request body and hardcodes `role: 'customer'`. Admins can only be created manually via `backend/scripts/createAdmin.js`.

**21. How do you prevent unauthorized admin API access?**  
Every `/api/admin/*` router runs `authenticate` followed by `authorizeRoles('admin')` on the backend, returning `401` without a valid JWT and `403` for customers.

**22. How are passwords protected in the database?**  
A Mongoose `pre('save')` hook hashes passwords with `bcryptjs` (10 salt rounds). The `password` field has `select: false` and is stripped from both `toJSON` and `toSafeObject()`.

**23. What is the security trade-off of storing JWTs in `localStorage`?**  
It keeps the student-project Bearer flow simple and persists across reloads, but JavaScript can read `localStorage` (making XSS defense essential). Production systems often move tokens to `HttpOnly`, `Secure`, `SameSite` cookies with CSRF protection.

**24. How does the application protect API keys?**  
Keys live only in backend environment variables (`.env` / Render dashboard), never in `VITE_*` frontend variables. `.gitignore` blocks `.env` files, error handlers redact keys, and `validateEnv()` / `stripe.js` reject `sk_live_*` keys during verification.

**25. How do you prevent spreadsheet formula injection in CSV exports?**  
`sanitizeCsvCell()` prefixes any cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`) before RFC-4180 escaping.

**26. How do email templates prevent HTML/XSS injection?**  
All dynamic and AI-generated strings pass through `escapeHtml()` before rendering, and CTA links pass `isSafeHttpUrl()` (blocking `javascript:` URLs).

**27. What rate limits are enforced?**  
`authRateLimiter` allows 25 requests / 15 min on `/api/auth/login` and `/api/auth/register`; `apiRateLimiter` allows 300 requests / 15 min on `/api` (skipping `/health` and webhooks).

---

## F. Stripe Payments

**28. Why are Stripe Price IDs resolved on the backend?**  
So a malicious client cannot modify a checkout request body to pay `$1` for a `$49` Enterprise plan.

**29. Why are Stripe webhooks required instead of trusting the success redirect URL?**  
Anyone can type `/customer/subscription/success` into the browser. Only a cryptographically signed server-to-server Stripe webhook proves payment/subscription state changed.

**30. Why must webhook routes use `express.raw` BEFORE `express.json`?**  
Stripe's signature (`stripe-signature`) is computed over the exact raw request body bytes. Parsing it into JSON first breaks signature verification.

**31. How are duplicate Stripe webhook events handled?**  
Each Stripe event ID is inserted into `StripeEvent` (unique index) before running side effects. Already `processed` or `processing` events return `200 { duplicate: true }`. If a prior attempt explicitly ended in `failed`, our Step 13 fix atomically reclaims it for retry.

**32. How do out-of-order invoice webhooks avoid breaking status?**  
`syncInvoiceFromStripe()` ranks statuses (`draft: 1`, `open: 2`, terminal `paid`/`void`/`uncollectible`: `3`) and refuses to regress a higher-ranked status to a lower-ranked one.

**33. What proration behavior is used on plan changes?**  
`none` while `trialing` (so no charge happens during the 7-day trial) and `create_prorations` while `active`.

---

## G. AI & Gemini Integration

**34. Why is Gemini NOT used to calculate churn scores?**  
Churn scoring affects business prioritization and must be deterministic, explainable, auditable, and repeatable. LLMs are probabilistic and could change scores unexpectedly — so Gemini only drafts retention strategies and messages.

**35. What happens if Gemini returns invalid JSON?**  
`geminiRetentionService.js` strips markdown fences, validates required fields/enums/lengths, makes **at most 1 repair call**, and otherwise fails safely with `502 AI_INVALID_OUTPUT`.

**36. Can Gemini send emails or apply discounts automatically?**  
No. Generated drafts are always stored as `pending`. Only drafts explicitly set to `approved` by an admin can be sent via SMTP, and no automated discounts are applied.

**37. How is customer privacy protected when calling Gemini?**  
`customerContextService.js` excludes passwords, emails, JWTs, Stripe IDs, and card details — sending only name, plan, status, churn snapshot, usage counts, and payment failure flags.

---

## H. Churn Prediction

**38. How is churn risk calculated?**  
Three deterministic rules summing to `0–95`: `NO_LOGIN_7_DAYS` (`+30`), `FALLING_USAGE` (`+25` if recent 7d usage `< 50%` of previous 7d), and `FAILED_PAYMENT` (`+40`, counted at most once).

**39. What are the risk category thresholds?**  
`LOW`: `0–29`, `MEDIUM`: `30–59`, `HIGH`: `60–95`.

**40. Why does the system track `dataQuality` flags?**  
To avoid mistaking a brand-new customer (missing login/usage/invoice history) for a verified healthy customer. Missing data adds `0` points but explicitly marks `MISSING` or `INSUFFICIENT`.

**41. Which subscriptions are eligible for churn scoring?**  
Only `trialing`, `active`, and `past_due` subscriptions. Customers with no subscription, fully `canceled`, or `incomplete` checkouts are excluded.

---

## I. Analytics & Reporting

**42. What is MRR and how is it calculated in SubscribeBox?**  
Monthly Recurring Revenue — normalized sum of **active paid subscriptions only** (yearly divided by 12; trials, canceled, and past-due excluded).

**43. What is ARR?**  
Annual Recurring Revenue = `normalized MRR × 12`.

**44. How is Churn Rate calculated safely when there are 0 active subscriptions at period start?**  
`(canceled during period / active at period start) × 100`. When the denominator is `0`, it returns `null` (`N/A`) instead of `NaN` or `Infinity`.

**45. How are different currencies handled in analytics?**  
MongoDB aggregations group strictly by `currency` — USD, EUR, etc. are never added together into a single misleading total without exchange-rate conversion.

