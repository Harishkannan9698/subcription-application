# SubscribeBox — API Learning Guide

A quick study reference pairing every implemented endpoint group with its **controller**, **service**, **role**, and **sample call** (no fake endpoints included). For full schemas and query parameters, see [api-documentation.md](api-documentation.md).

---

| Group | Method & Path | Role | Controller → Service |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` · `/live` · `/ready` | Public | `healthRoutes.js` → `db.getDatabaseStatus()` |
| **Auth** | `POST /api/auth/register` · `/login` | Public (25/15m) | `authController.js` → `User`, `tokenUtils`, `activityService` |
| **Auth** | `GET /api/auth/me` · `POST /api/auth/logout` | Any auth | `authController.js` |
| **Auth** | `GET/PATCH /api/auth/notification-preferences` | Any auth | `emailController.js` → `User` |
| **Auth** | `PATCH /api/auth/onboarding` | `customer` | `authController.js` → `User` |
| **Auth** | `GET /api/auth/customer-check` · `/admin-check` | Role-scoped | `authController.js` |
| **Subscriptions** | `GET /api/subscriptions/plans` | Public | `subscriptionController.js` → `plans.js` |
| **Subscriptions** | `POST /api/subscriptions/checkout` · `/cancel` · `/resume` · `/change-plan` · `GET /my-subscription` | `customer` | `subscriptionController.js` → `stripeSyncService` |
| **Webhooks** | `POST /api/stripe/webhook` *(alias: `/api/webhooks/stripe`)* | Stripe sig | `stripeWebhookController.js` → `stripeSyncService`, `emailService`, `notificationService` |
| **Invoices** | `GET /api/invoices/my-invoices` · `/:invoiceId` · `/:invoiceId/pdf` | `customer` (owner) | `invoiceController.js` → `Invoice` |
| **Admin Invoices** | `GET /api/admin/invoices/summary` · `/` · `/:invoiceId` | `admin` | `invoiceController.js` → `Invoice` |
| **Notifications** | `GET /api/notifications` · `PATCH /read-all` · `PATCH /:id/read` | Any auth (owner) | `notificationController.js` → `notificationService` |
| **Global Search** | `GET /api/admin/search?q=<term>` | `admin` | `searchController.js` → `User`, `Subscription`, `Invoice` |
| **Activity** | `POST /api/activity/track` · `GET /my-activity` · `/my-summary` | `customer` | `activityController.js` → `activityService` |
| **Admin Activity** | `GET /api/admin/activity/summary` · `/` · `/:userId` | `admin` | `activityController.js` → `activityService` |
| **Churn** | `GET /api/admin/churn/summary` · `/` · `/:userId` · `POST /run-assessment` | `admin` | `churnController.js` → `churnScoringJob`, `churnScoringService` |
| **AI Retention** | `GET /api/admin/retention/summary` · `/` · `/:id` · `POST /generate/:userId` · `PATCH /:id` · `POST /:id/send-email` | `admin` | `retentionController.js` → `customerContextService`, `geminiRetentionService`, `emailService`, `notificationService` |
| **Emails** | `GET /api/admin/emails/smtp-status` · `/summary` · `/` · `/:id` · `POST /:id/retry` | `admin` | `emailController.js` → `email.js`, `EmailLog` |
| **Analytics** | `GET /api/admin/analytics/overview` · `/revenue` · `/customers` · `/subscriptions` · `/churn` · `/recent-activity` | `admin` | `analyticsController.js` → `analyticsService`, `analyticsHelpers` |
| **Reports** | `GET /api/admin/reports/{customers,subscriptions,revenue,churn,activity}` + `/export` | `admin` | `reportController.js` → `reportService`, `csvGenerator` |

## Safe Sample `curl` Calls (Local Dev)
```bash
# 1. Check readiness
curl http://localhost:5000/api/health/ready

# 2. Fetch authoritative public plans
curl http://localhost:5000/api/subscriptions/plans

# 3. Authenticated call (replace <JWT> with your local test token)
curl -H "Authorization: Bearer <JWT>" http://localhost:5000/api/auth/me

# 4. Global admin search (admin JWT required)
curl -H "Authorization: Bearer <ADMIN_JWT>" "http://localhost:5000/api/admin/search?q=demo"
```

