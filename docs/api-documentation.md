# SubscribeBox — REST API Documentation

Base URL (local): `http://localhost:5000/api`  
Authentication header for protected routes: `Authorization: Bearer <JWT>`

Standard error envelope:
```json
{
  "success": false,
  "message": "Human-readable error description",
  "error": { "code": "ERROR_CODE", "statusCode": 400 }
}
```
*(In `NODE_ENV=production`, stack traces and raw `5xx` error details are omitted.)*

---

## 1. Health

### `GET /api/health`
- **Access:** Public (excluded from API rate limiter)
- **Purpose:** Reports live server and MongoDB connection status.
- **Response (`200` connected / `503` degraded):**
  ```json
  {
    "success": true,
    "message": "SubscribeBox API is running",
    "data": {
      "application": "SubscribeBox",
      "environment": "development",
      "server": "online",
      "database": "connected",
      "timestamp": "2026-12-29T06:00:00.000Z"
    }
  }
  ```

---

## 2. Authentication (`/api/auth`)

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public (rate-limited: 25/15m) | Always creates `role: "customer"` |
| `POST` | `/api/auth/login` | Public (rate-limited: 25/15m) | Returns JWT + safe user |
| `GET` | `/api/auth/me` | Authenticated | Loads live user from DB |
| `POST` | `/api/auth/logout` | Authenticated | Stateless Bearer notice |
| `GET` | `/api/auth/notification-preferences` | Authenticated | Returns preference flags |
| `PATCH` | `/api/auth/notification-preferences` | Authenticated | Updates `productUpdatesEnabled` |
| `GET` | `/api/auth/customer-check` | `customer` | RBAC verification helper |
| `GET` | `/api/auth/admin-check` | `admin` | RBAC verification helper |

**Example — `POST /api/auth/register`**
```json
{ "name": "Alex Rivera", "email": "alex@example.com", "password": "StrongPassword!1" }
```
- **201:** `{ "success": true, "message": "Customer account registered successfully.", "data": { "token": "<jwt>", "user": { "id": "...", "name": "Alex Rivera", "email": "alex@example.com", "role": "customer", "isActive": true } } }`
- **Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMIT_EXCEEDED`.

**Example — `POST /api/auth/login`**
```json
{ "email": "alex@example.com", "password": "StrongPassword!1" }
```
- **200:** `{ "success": true, "message": "Login successful.", "data": { "token": "<jwt>", "user": { ... } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE`, `429 RATE_LIMIT_EXCEEDED`.

**Example — `PATCH /api/auth/notification-preferences`**
```json
{ "productUpdatesEnabled": true }
```
- **Errors:** `400 INVALID_PREFERENCE`, `401 TOKEN_MISSING` / `INVALID_TOKEN` / `TOKEN_EXPIRED`.

---

## 3. Subscriptions & Stripe Webhooks (`/api/subscriptions`, `/api/stripe/webhook`)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/subscriptions/plans` | Public | Authoritative catalog (`starter`, `professional`, `enterprise`) & 7-day trial |
| `POST` | `/api/subscriptions/checkout` | `customer` | Creates Stripe Checkout Session with 7-day trial |
| `GET` | `/api/subscriptions/my-subscription` | `customer` | Customer's latest subscription + up to 25 invoices |
| `POST` | `/api/subscriptions/cancel` | `customer` | Schedules cancellation at period end |
| `POST` | `/api/subscriptions/resume` | `customer` | Resumes subscription scheduled to cancel |
| `POST` | `/api/subscriptions/change-plan` | `customer` | Changes plan (`none` proration in trial, `create_prorations` active) |
| `POST` | `/api/stripe/webhook` *(alias: `/api/webhooks/stripe`)* | Stripe raw-body signature | Idempotent Stripe event handler |

**Example — `POST /api/subscriptions/checkout`**
```json
{ "planId": "professional", "billingInterval": "month" }
```
- **200:** `{ "success": true, "message": "Checkout session created.", "data": { "sessionId": "cs_test_...", "url": "https://checkout.stripe.com/..." } }`
- **Errors:** `400 INVALID_PLAN` / `VALIDATION_ERROR`, `401`, `403`, `409 SUBSCRIPTION_ALREADY_EXISTS`, `503 STRIPE_PRICE_NOT_CONFIGURED` / `STRIPE_NOT_CONFIGURED`.

**Webhook Errors:** `400 INVALID_WEBHOOK_SIGNATURE`, `503 WEBHOOK_SECRET_MISSING`.  
**Handled Events:** `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.finalized`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, `invoice.marked_uncollectible`.

---

## 4. Invoices (`/api/invoices`, `/api/admin/invoices`)

| Method | Endpoint | Access | Query / Notes |
| --- | --- | --- | --- |
| `GET` | `/api/invoices/my-invoices` | `customer` | `page`, `limit` (`≤50`), `status`, `from`, `to`, `search`; includes currency-grouped summary |
| `GET` | `/api/invoices/:invoiceId` | `customer` (owner only) | Lookup by Mongo `_id` or `stripeInvoiceId`; records `viewed_invoice` activity |
| `GET` | `/api/invoices/:invoiceId/pdf` | `customer` (owner only) | Returns validated `https://` Stripe PDF URL |
| `GET` | `/api/admin/invoices/summary` | `admin` | Status counts + MongoDB currency-grouped totals |
| `GET` | `/api/admin/invoices` | `admin` | `page`, `limit`, `status`, `from`, `to`, `search` (invoice # or customer email/name) |
| `GET` | `/api/admin/invoices/:invoiceId` | `admin` | Read-only single invoice detail |

- **Errors:** `400 INVALID_STATUS_FILTER` / `INVALID_DATE_FILTER`, `401`, `403 FORBIDDEN`, `404 INVOICE_NOT_FOUND` / `INVOICE_PDF_UNAVAILABLE`.

---

## 5. Activity Tracking (`/api/activity`, `/api/admin/activity`)

| Method | Endpoint | Access | Query / Body |
| --- | --- | --- | --- |
| `POST` | `/api/activity/track` | `customer` | `{ action, metadata?, eventId? }` or `{ activityType, feature, description?, metadata?, eventId? }` |
| `GET` | `/api/activity/my-activity` | `customer` | `page`, `limit`, `activityType`, `feature`, `from`, `to` |
| `GET` | `/api/activity/my-summary` | `customer` | Totals, logins, last login, 7d vs previous 7d, feature breakdown |
| `GET` | `/api/admin/activity/summary` | `admin` | Global totals, active (7d), no login (7d), insufficient data, daily UTC stats |
| `GET` | `/api/admin/activity` | `admin` | `page`, `limit`, `search`, `activityType`, `feature`, `from`, `to` |
| `GET` | `/api/admin/activity/:userId` | `admin` | Customer-specific timeline & summary |

**Example — `POST /api/activity/track`**
```json
{ "action": "viewed_billing", "eventId": "billing-visit-uuid-123" }
```
- **201:** `{ "success": true, "message": "Activity recorded.", "data": { "recorded": true, "duplicate": false, "activity": { ... } } }`
- **200 (duplicate `eventId`):** `{ "success": true, "data": { "recorded": false, "duplicate": true } }`
- **Errors:** `400 INVALID_ACTIVITY_ACTION` / `INVALID_ACTIVITY_TYPE` / `INVALID_ACTIVITY_FEATURE` / `INVALID_USER_ID`, `401`, `403`, `404 USER_NOT_FOUND`.

---

## 6. Churn Monitoring (`/api/admin/churn`)

All endpoints require `admin` role.

| Method | Endpoint | Purpose | Query / Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/churn/summary` | Risk distribution (`LOW`/`MEDIUM`/`HIGH`), eligible count, job status | — |
| `POST` | `/api/admin/churn/run-assessment` | Manually runs scoring across eligible customers | Overlap-locked (`409 ASSESSMENT_IN_PROGRESS`) |
| `GET` | `/api/admin/churn` | Paginated latest assessments | `page`, `limit`, `riskLevel`, `search`, `sortBy` (`riskScore`/`assessmentDate`), `sortOrder` |
| `GET` | `/api/admin/churn/:userId` | Detailed rule breakdown, failed invoices & history | — |

- **Errors:** `400 INVALID_RISK_LEVEL` / `INVALID_USER_ID`, `401`, `403`, `404 USER_NOT_FOUND`, `409 ASSESSMENT_IN_PROGRESS`.

---

## 7. AI Retention Recommendations (`/api/admin/retention`)

All endpoints require `admin` role.

| Method | Endpoint | Purpose | Body / Query |
| --- | --- | --- | --- |
| `GET` | `/api/admin/retention/summary` | Status/risk/type aggregations (no invented success rates) | — |
| `POST` | `/api/admin/retention/generate/:userId` | Builds secret-free context, calls Gemini, saves `pending` draft | In-flight lock (`409 GENERATION_IN_PROGRESS`) |
| `GET` | `/api/admin/retention` | Paginated recommendation history | `page`, `limit`, `status`, `riskLevel`, `recommendationType`, `search` |
| `GET` | `/api/admin/retention/:recommendationId` | Full recommendation detail | — |
| `PATCH` | `/api/admin/retention/:recommendationId` | Edit draft & update status (`approved` / `rejected` / `edited`) | `{ subject?, generatedMessage?, adminNotes?, status? }` |
| `POST` | `/api/admin/retention/:recommendationId/send-email` | Sends ONLY `approved`, unsent draft to `User` email | 2s per-admin cooldown (`429 SEND_RATE_LIMITED`) |

- **Errors:** `400 APPROVAL_REQUIRED` / `INVALID_STATUS` / `INVALID_SUBJECT` / `INVALID_MESSAGE`, `404 CHURN_ASSESSMENT_NOT_FOUND` / `RECOMMENDATION_NOT_FOUND`, `409 EMAIL_ALREADY_SENT` / `DUPLICATE_EMAIL` / `GENERATION_IN_PROGRESS`, `429 AI_RATE_LIMITED`, `502 AI_INVALID_OUTPUT` / `AI_SERVICE_ERROR`, `503 GEMINI_NOT_CONFIGURED` / `EMAIL_NOT_CONFIGURED`, `504 AI_TIMEOUT`.

---

## 8. Email Logs & Retry (`/api/admin/emails`)

All endpoints require `admin` role.

| Method | Endpoint | Purpose | Query / Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/emails/smtp-status` | Safe non-secret SMTP config check | — |
| `GET` | `/api/admin/emails/summary` | Counts (`sent`, `failed`, `pending`) + recent 6 logs | Notes SMTP acceptance ≠ inbox delivery |
| `GET` | `/api/admin/emails` | Paginated email audit logs | `page`, `limit`, `search`, `emailType`, `deliveryStatus`, `from`, `to` |
| `GET` | `/api/admin/emails/:emailLogId` | Single email log detail (with `textBody`) | — |
| `POST` | `/api/admin/emails/:emailLogId/retry` | Retries ONLY `failed` emails preserving original content & recipient | Concurrency-locked (`409 RETRY_IN_PROGRESS`) |

- **Errors:** `400 RETRY_NOT_ELIGIBLE` / `RETRY_CONTENT_MISSING` / `INVALID_EMAIL_TYPE`, `404 EMAIL_LOG_NOT_FOUND`, `409 RETRY_IN_PROGRESS`, `502 SMTP_RETRY_FAILED`.

---

## 9. Analytics (`/api/admin/analytics`)

All endpoints require `admin` role and accept `preset=7d | 30d | 90d | 12m` or `preset=custom&from=YYYY-MM-DD&to=YYYY-MM-DD`.

| Method | Endpoint | Data Returned |
| --- | --- | --- |
| `GET` | `/api/admin/analytics/overview` | MRR, ARR, total customers, active subs, trials, churn rate, per-currency revenue growth |
| `GET` | `/api/admin/analytics/revenue` | Collected revenue, trend, revenue by plan, interval split, paid/failed counts |
| `GET` | `/api/admin/analytics/customers` | Total/new/active/trial/unsubscribed counts, growth series, plan distribution |
| `GET` | `/api/admin/analytics/subscriptions` | Status summary, plan & interval splits, new/canceled trends |
| `GET` | `/api/admin/analytics/churn` | Risk distribution, avg score, high-risk trend, recent risk score increases |
| `GET` | `/api/admin/analytics/recent-activity` | Latest Stripe-synchronized subscription activity rows |

- **Errors:** `400 INVALID_DATE_RANGE`, `401`, `403`.

---

## 10. Reports & Streaming CSV Exports (`/api/admin/reports`)

All endpoints require `admin` role. Shared query filters: `from`, `to`, `planId`, `billingInterval`, `subscriptionStatus`, `invoiceStatus`, `riskLevel`, `activityType`, `sortOrder` (`asc`/`desc`), `page`, `limit` (`≤50`).

| Report Type | Paginated JSON Preview | Streaming CSV Export (`max 5,000 rows`) |
| --- | --- | --- |
| Customers | `GET /api/admin/reports/customers` | `GET /api/admin/reports/customers/export` |
| Subscriptions | `GET /api/admin/reports/subscriptions` | `GET /api/admin/reports/subscriptions/export` |
| Revenue | `GET /api/admin/reports/revenue` | `GET /api/admin/reports/revenue/export` |
| Churn | `GET /api/admin/reports/churn` | `GET /api/admin/reports/churn/export` |
| Activity | `GET /api/admin/reports/activity` | `GET /api/admin/reports/activity/export` |

- **CSV Headers:** `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="subscribebox-*.csv"`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.
- **Errors:** `400 INVALID_REPORT_FILTER`, `401`, `403`, `413 EXPORT_LIMIT_EXCEEDED`.

