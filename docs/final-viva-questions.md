# SubscribeBox — Final Viva Questions & Answers (55 Q&A)

Concise, technically accurate answers aligned strictly with the actual SubscribeBox implementation.

---

## A. Project Fundamentals
1. **What is SubscribeBox?** A full-stack SaaS subscription management platform combining Stripe Test Mode billing, activity tracking, rule-based churn scoring, Gemini AI retention drafts, SMTP audit logs, analytics, and CSV reports.
2. **Why was this project developed?** To help SaaS teams manage recurring billing and identify/retain at-risk subscribers transparently inside one platform.
3. **What problem does it solve?** It eliminates fragmented spreadsheets, delayed churn awareness, unreviewed automated emails, and unsafe reporting.
4. **What are its main modules?** Public/Pricing, Auth & RBAC, Customer Portal, Admin Console, Stripe Webhooks, Activity Tracking, Churn Engine, Gemini Retention, Email System, Analytics, Reports, and Notification Center.
5. **Who are the two user roles?** `customer` and `admin`.

## B. Frontend
6. **What is React?** A component-based JavaScript library for building interactive user interfaces using reusable components and reactive state.
7. **Why use Vite?** Fast ES-module dev server/HMR and optimized Rollup production builds with manual chunk splitting (`icons`, `vendor`, `http`).
8. **What is React Router?** A client-side routing library (`react-router-dom` v7) mapping URLs like `/customer/billing` and `/admin/churn` to nested layouts without full page reloads.
9. **How is API integration implemented?** Through a centralized Axios client (`frontend/src/services/api.js`) configured via `VITE_API_BASE_URL` with Bearer JWT request and `401` response interceptors.
10. **How is state managed?** React Context (`AuthContext`, `ToastContext`) for global auth/notifications, local `useState`/`useCallback`/`useEffect` hooks, and custom hooks (`useAuth`, `useAnalytics`, `useReports`, `useActivityTracking`, `useDebounce`).
11. **How did you reduce initial bundle size?** Route-level `React.lazy()` + `<Suspense>` in `App.jsx` cut the main entry chunk from `389.13 kB` to `278.27 kB`.

## C. Backend
12. **What is Node.js?** A JavaScript runtime allowing the backend to share the same language as the React frontend with non-blocking asynchronous I/O.
13. **What is Express?** A minimalist Node.js web framework used to structure REST routes, middleware, validation, and centralized error handling.
14. **What is a REST API?** An HTTP architecture using standard methods (`GET`, `POST`, `PATCH`) and status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`, `503`) to exchange JSON or streamed CSV data.
15. **What is middleware?** Functions executed in sequence on each request (e.g., `requestIdMiddleware`, `helmet`, `cors`, `express.raw`, `apiRateLimiter`, `authenticate`, `authorizeRoles`, `errorMiddleware`).
16. **How are errors handled?** Centrally in `backend/middleware/errorMiddleware.js`, returning a uniform `{ success: false, message, error: { code, statusCode, requestId } }` shape while hiding stack traces and raw `5xx` details in production.
17. **Why separate `app.js` and `server.js`?** `app.js` configures Express cleanly for direct testing; `server.js` validates env vars, connects MongoDB, listens on `PORT`, starts optional cron, and handles graceful shutdown.

## D. Database
18. **Why MongoDB?** Its document model cleanly represents SaaS payloads (churn factor subdocs, sanitized activity metadata, AI context snapshots) while supporting fast aggregation pipelines.
19. **What is Mongoose?** An ODM library that defines schemas, validation rules, hooks (`pre('save')`), indexes, and safe serialization methods for MongoDB.
20. **What is a schema?** A blueprint defining document fields, types, enums, defaults, and constraints (e.g., `User`, `Subscription`, `Invoice`, `ChurnRisk`, `Notification`).
21. **How many Mongoose models exist?** Nine: `User`, `Subscription`, `Invoice`, `StripeEvent`, `Activity`, `ChurnRisk`, `RetentionRecommendation`, `EmailLog`, and `Notification`.
22. **How are customer records related to subscriptions?** Each `Subscription` stores a required `user` `ObjectId` referencing `User` (one-to-many historical relationship, indexed for fast lookup).
23. **Why use a partial unique index on `ChurnRisk`?** `{ user: 1, isLatest: 1 }` filtered to `isLatest: true` ensures exactly one current risk snapshot per customer while preserving historical records.

## E. Authentication & Security
24. **What is JWT?** JSON Web Token — a signed token carrying `{ sub: userId, role }` verified on every protected request using `JWT_SECRET`.
25. **How is password hashing performed?** Automatically inside `User.js`'s `pre('save')` hook using `bcryptjs` (10 salt rounds); `password` uses `select: false` and is omitted from responses.
26. **What is RBAC?** Role-Based Access Control restricting `/customer/*` to `customer` and `/admin/*` to `admin`.
27. **How are admin routes protected?** Every `/api/admin/*` router enforces `authenticate` (reloading live DB user) followed by `authorizeRoles('admin')`, returning `401`/`403` on unauthorized access.
28. **How is customer role escalation prevented?** `POST /api/auth/register` hardcodes `role: 'customer'`; admins are bootstrapped only via `backend/scripts/createAdmin.js`.
29. **How are CSV exports protected?** `sanitizeCsvCell()` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` to block spreadsheet formula injection.
30. **How are email templates secured?** Every dynamic/AI field passes through `escapeHtml()`, and CTAs pass `isSafeHttpUrl()` (blocking `javascript:` URLs).

## F. Stripe
31. **What is Stripe Checkout?** A Stripe-hosted payment page so sensitive card numbers never pass through our servers or database.
32. **How does a seven-day trial work?** `POST /api/subscriptions/checkout` sets `subscription_data: { trial_period_days: 7 }` on the Checkout Session.
33. **What is a webhook?** A signed server-to-server HTTP POST from Stripe notifying our backend of real billing events (checkout completed, invoice paid/failed, subscription deleted).
34. **Why is webhook signature verification necessary?** To reject forged requests claiming a payment succeeded; `express.raw` must run before `express.json` so HMAC signature verification matches raw bytes.
35. **How are duplicate webhook events handled?** Each event ID is stored uniquely in `StripeEvent`; `processed`/`processing` duplicates return `200 { duplicate: true }`, while previously `failed` attempts are reclaimed for safe retry.
36. **How are invoices synchronized?** `syncInvoiceFromStripe()` upserts by `stripeInvoiceId`, retrieves missing fields from Stripe if needed, and prevents out-of-order deliveries from regressing terminal statuses (`paid`/`void`/`uncollectible`).

## G. Churn Prediction
37. **What is customer churn?** When a customer cancels or stops renewing their subscription.
38. **How is the risk score calculated?** Three deterministic rules in `churnScoringService.js`: `NO_LOGIN_7_DAYS` (`+30`), `FALLING_USAGE` (`+25`), and `FAILED_PAYMENT` (`+40`, capped once).
39. **Why is the score capped at 95?** `30 + 25 + 40 = 95`, matching the exact three rule weights; clamped to `[0, 95]`.
40. **What are Low, Medium, and High risk categories?** `LOW`: `0–29`, `MEDIUM`: `30–59`, `HIGH`: `60–95`.
41. **Why is rule-based scoring used instead of AI?** It is deterministic, transparent, explainable, and never silently treats missing data as healthy engagement (`MISSING` / `INSUFFICIENT` flags).
42. **Which subscriptions are assessed?** Only `trialing`, `active`, and `past_due` subscriptions.

## H. Gemini AI
43. **Why is Gemini integrated?** To draft personalized, context-aware customer retention strategies and email messages quickly for admins to review.
44. **What data is sent to Gemini?** Minimal context: customer name, plan, status, billing interval, cancellation flag, churn snapshot, triggered rules, last login date, usage counts, data quality, and payment failure flags — **no passwords, emails, tokens, Stripe IDs, or card details**.
45. **What does Gemini generate?** Validated JSON: `recommendationType`, `suggestedStrategy`, `reason`, `suggestedOffer`, `subject`, `generatedMessage`, and `adminNextAction`.
46. **Why does an admin review recommendations?** To prevent inaccurate, off-tone, or unauthorized discount promises; drafts stay `pending` and only explicitly `approved` drafts can be sent.
47. **What happens if Gemini returns malformed JSON?** Fences are stripped, schema is validated, one repair retry runs, and otherwise `502 AI_INVALID_OUTPUT` is returned safely.

## I. Deployment & Testing
48. **What is Vercel?** A cloud hosting platform for deploying the React/Vite static frontend (`frontend/vercel.json` handles SPA rewrites).
49. **What is Render?** A cloud platform hosting the Node.js/Express API (`render.yaml` configures `npm start`, `healthCheckPath`, and env vars).
50. **What is MongoDB Atlas?** Managed cloud MongoDB service supplying `MONGODB_URI`.
51. **What is environment configuration?** Separating secrets/URLs (`backend/.env`, `frontend/.env`, platform dashboards) from source code; templates live in `.env.example`.
52. **How is the application tested?** Built-in `node:test` (`npm --prefix backend test`: `34/34 passed` across 9 suites), ESLint (`0`), Vite build (`0`), and `npm audit --omit=dev` (`0` vulnerabilities).

## J. Limitations
53. **What are the current limitations?** Not yet live-deployed; Forgot Password is a UI demo; Customer Profile is read-only; no screenshots/video captured yet; `localStorage` JWT trade-off; single-instance in-process locks.
54. **What improvements can be made?** Forgot Password & Profile edit APIs, `HttpOnly` refresh-token cookies, Redis locks, FX multi-currency conversion, and Playwright E2E CI.
55. **What would be required for production use?** Rotating the Step 5 chat key, deploying Atlas (with Cloud Backups) + Render + Vercel, verifying live Stripe webhooks/Gemini/SMTP, uptime monitoring on `/api/health/ready`, and completing full E2E/browser QA.

