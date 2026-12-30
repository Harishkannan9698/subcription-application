# SubscribeBox — Administrator Guide

This guide covers all implemented tools available to authenticated `admin` accounts.

## 1. Admin Account Access
- Admin accounts cannot be registered publicly. Create one manually using `npm --prefix backend run seed:admin` with `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`.
- Sign in at `/login` to be redirected to `/admin`.

## 2. Global Admin Search (`Search...` in Header)
- Press the **Search...** button in the top bar of any admin page to open `GlobalSearchModal`.
- Queries are debounced (`300ms`) and executed on `GET /api/admin/search` (admin-only, regex-escaped, minimum 2 characters).
- Searches across **Customers** (name, email), **Subscriptions** (`stripeSubscriptionId`, `stripeCustomerId`, `planId`), and **Invoices** (`invoiceNumber`, `stripeInvoiceId`).

## 3. Notification Center (Header Bell)
- Displays real admin notifications (for example, when an admin approves a retention draft via `PATCH /api/admin/retention/:id`).
- Supports unread badge counts, mark read, mark all read, and paginated **Load more**.

## 4. Analytics Dashboard (`/admin`)
- Live backend calculations for **MRR**, **ARR**, **Total Customers**, **Active Subscriptions**, **Trial Customers**, **Churn Rate**, and currency-separated **Revenue Growth**.
- Global UTC date filters: `7d`, `30d`, `90d`, `12m`, or custom `from`/`to`.
- Charts cover revenue trends, customer growth, subscription distributions, and churn risk distribution.

## 5. Customers, Subscriptions & Invoices
- **`/admin/customers`:** Live customer table from MongoDB with plan/status filters, pagination, and detail modal.
- **`/admin/subscriptions`:** Live Stripe-synchronized subscriptions with plan/status filters and pagination.
- **`/admin/invoices`:** Read-only all-customer invoice table with search, date/status filters, and detail modal. Payment statuses cannot be manually overwritten.

## 6. Churn Monitoring & AI Retention (`/admin/churn`, `/admin/retention`)
- Trigger manual churn scoring on `/admin/churn` (overlap-protected).
- Inspect rule scores (`+30` no login, `+25` falling usage, `+40` failed payment; max `95`) and `dataQuality` flags.
- Generate Gemini retention drafts (`pending`), edit copy/notes, **Approve** or **Reject**, and send **only approved** drafts to the customer's stored email address.

## 7. Emails & Reports (`/admin/emails`, `/admin/reports`)
- Monitor SMTP status, delivery audit logs, and retry failed emails on `/admin/emails`.
- Preview and download streaming UTF-8, RFC-4180, formula-injection-safe CSV exports for Customers, Subscriptions, Revenue, Churn, and Activity on `/admin/reports` (max `5,000` rows per export).

