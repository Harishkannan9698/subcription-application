# SubscribeBox — Backup & Recovery Plan

> **Important:** Do not run destructive restoration tests against live production data. Always restore to an isolated staging database first.

## 1. MongoDB Atlas Backup Options
- **M0 (Free Tier):** Does not include automated continuous backups — schedule periodic read-only `mongodump` snapshots to encrypted off-site storage if used for real data.
- **M10+ (Production Tier):** Enable **Cloud Backup** with daily snapshots (retained ≥ 7 days) and weekly snapshots (retained ≥ 4 weeks). Enable Point-in-Time Restore if RPO < 1 hour is required.

## 2. Database Restoration Procedure
1. Identify the target snapshot timestamp in **MongoDB Atlas → Backup → Snapshots**.
2. Restore to a **new temporary cluster/database** first (never overwrite live production directly).
3. Verify record counts and uniqueness across critical collections:
   - `users`, `subscriptions`, `invoices`, `stripeevents`, `activities`, `churnrisks`, `retentionrecommendations`, `emaillogs`, `notifications`.
4. Confirm indexes exist (`User.email`, `Subscription.stripeSubscriptionId`, `Invoice.stripeInvoiceId`, `StripeEvent.stripeEventId`, partial unique `ChurnRisk.{user, isLatest}`).
5. Re-sync any billing gap by checking **Stripe Dashboard → Events** for events occurring after the snapshot timestamp.
6. Update `MONGODB_URI` on Render only after verification passes.

## 3. Environment Secret Recovery
- Maintain an encrypted backup of required secret names/values in a password manager (never in Git, chat, or plaintext files).
- **Secrets to track:** `MONGODB_URI`, `JWT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, 6 `STRIPE_*_PRICE_ID`, `GEMINI_API_KEY`, `SMTP_PASSWORD`.
- Rotating `JWT_SECRET` safely invalidates all existing Bearer tokens (users simply sign in again).

## 4. Application Redeployment Procedure
- **Backend (Render):** Trigger manual deploy from `main` in Render dashboard using [render.yaml](../render.yaml); verify `GET /api/health/ready` returns `200`.
- **Frontend (Vercel):** Trigger deploy from `main` (`frontend/` root); verify nested SPA route refresh (e.g., `/admin/reports`) returns `200`.

