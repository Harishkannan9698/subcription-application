# SubscribeBox — Customer User Guide

This guide covers all implemented features available to authenticated `customer` accounts.

## 1. Registration & Optional Onboarding
1. Sign up at `/register` using your name, email, and an 8+ character password.
2. Public registration always creates a `customer` account.
3. On your first visit to `/customer`, an optional 3-step **Welcome Guide** (`CustomerOnboardingModal`) introduces SubscribeBox, lets you browse plans, or lets you skip directly to the dashboard.
4. Once completed or skipped, onboarding completion is saved in MongoDB (`PATCH /api/auth/onboarding`) and does not repeat.

## 2. Customer Dashboard (`/customer`)
- **Contextual Banners:**
  - **Free Trial Countdown:** Displays remaining days calculated directly from your real Stripe `trialEnd` date.
  - **Payment Failed (`past_due`):** Alerts you and links directly to `/customer/billing`.
  - **Scheduled Cancellation:** Shows the exact period-end date and links to resume.
- **KPI Cards:** Total Activities, Total Logins, Last Login, and Current Plan.
- **Feature Usage & Activity History:** Paginated live MongoDB activity log showing logins, page views, invoice views, and subscription actions.

## 3. Subscription Management (`/customer/subscription` & `/pricing`)
- Compare **Starter**, **Professional**, and **Enterprise** plans (Monthly or Yearly).
- Click **Select Plan** to open Stripe Checkout (Test Mode) with a 7-day free trial.
- **Change Plan:** Uses Stripe proration (`none` while trialing, `create_prorations` when active).
- **Cancel / Resume:** Schedules cancellation at period end or resumes an active/trialing subscription scheduled to cancel.
- Confirmation dialogs prevent accidental clicks.

## 4. Billing & Invoices (`/customer/billing`)
- View real Stripe-synchronized invoices, status badges (`paid`, `open`, `draft`, `void`, `uncollectible`), currency-safe totals, date/status filters, search, and pagination.
- Open any invoice modal for details and click **Download PDF** to access the Stripe-hosted invoice PDF (when available).

## 5. Notification Center (Header Bell)
- Shows real account notifications created from verified Stripe webhook events (`trial_ending`, `payment_succeeded`, `payment_failed`, `subscription_canceled`, `subscription_renewed`).
- Click a notification to mark it read and navigate to its related page, or click **Mark all read**.
- Notifications are strictly isolated to your own account.

## 6. Profile & Settings (`/customer/profile`, `/customer/settings`)
- View live account metadata synced from `GET /api/auth/me` (profile editing API is not yet implemented).
- Toggle optional product update email preferences while keeping essential billing/subscription emails active.

