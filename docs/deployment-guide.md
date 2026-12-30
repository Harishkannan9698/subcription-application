# SubscribeBox — Complete Deployment Guide

This guide deploys SubscribeBox using **MongoDB Atlas** (database), **Render** (Node.js API), and **Vercel** (React SPA). Keep **Stripe in Test Mode** until end-to-end verification succeeds.

---

## 1. MongoDB Atlas Setup
1. Create a free (M0) or production (M10+) Atlas cluster.
2. Under **Database Access**, create a least-privilege user with `readWrite` permission on the SubscribeBox database only.
3. Under **Network Access**, restrict IP access where practical (allow Render outbound IPs or temporary `0.0.0.0/0` during initial staging setup).
4. Copy the SRV connection string (`mongodb+srv://...`) — URL-encode special characters in the password.
5. Save as `MONGODB_URI` (`MONGO_URI` is also accepted as an alias).

## 2. Stripe Test Mode & Webhook Configuration
1. Sign in to Stripe Dashboard and enable **Test mode**.
2. Create 3 products with 6 recurring USD prices:
   - **Starter:** `\$9/month`, `\$90/year`
   - **Professional:** `\$19/month`, `\$190/year`
   - **Enterprise:** `\$49/month`, `\$490/year`
3. Record `STRIPE_SECRET_KEY` (`sk_test_...` only — `sk_live_*` is blocked by code), `VITE_STRIPE_PUBLISHABLE_KEY` (`pk_test_...`), and all 6 `STRIPE_*_PRICE_ID` values.
4. After deploying the Render backend, open **Developers → Webhooks → Add endpoint**:
   - **URL:** `https://<your-render-domain>/api/stripe/webhook` *(alias `/api/webhooks/stripe` also mounted)*
   - **Events:** `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.finalized`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, `invoice.marked_uncollectible`.
5. Copy the signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` on Render and redeploy.

## 3. Gemini API Configuration
1. Generate a fresh API key in Google AI Studio *(do not reuse any key shared in chat)*.
2. Set `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-2.5-flash` on Render only (never in `VITE_*` variables).

## 4. SMTP Configuration
- Recommended for initial verification: Mailtrap, Ethereal, or a dedicated test Gmail account with **2-Step Verification + 16-character App Password** (never your regular password).
- Set `SMTP_HOST`, `SMTP_PORT` (`587`), `SMTP_SECURE` (`false`), `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM_NAME` (`SubscribeBox`), and `EMAIL_FROM_ADDRESS`.

## 5. Backend Deployment (Render)
1. Push your latest commit to GitHub.
2. In Render, choose **New → Blueprint** and select this repository (reads [render.yaml](../render.yaml)).
   - `rootDir`: `backend`
   - `buildCommand`: `npm install`
   - `startCommand`: `npm start`
   - `healthCheckPath`: `/api/health`
   - `NODE_ENV`: `production`
   - `ENABLE_CHURN_CRON`: `"false"` (recommended on sleeping tiers; trigger `POST /api/admin/churn/run-assessment` from an external scheduler instead)
3. Populate all `sync: false` environment variables in Render dashboard.
4. Deploy and confirm `https://<your-render-domain>/api/health/ready` returns `200`.
5. Bootstrap the first admin user once from a secure shell pointed at Atlas:
   ```bash
   npm --prefix backend run seed:admin
   ```

## 6. Frontend Deployment (Vercel)
1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Build Command: `npm run build` · Output Directory: `dist`.
3. [frontend/vercel.json](../frontend/vercel.json) automatically applies SPA route rewrites (`/(.*) -> /index.html`) and security headers.
4. Set environment variables:
   - `VITE_API_BASE_URL=https://<your-render-domain>/api`
   - `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...`
5. Deploy and copy your Vercel URL into `FRONTEND_URL` on Render (comma-separated for multiple domains). Redeploy Render so CORS allows the Vercel origin.

## 7. Post-Deployment Verification Checklist
- [ ] `GET /api/health/live` → `200`, `GET /api/health/ready` → `200` (`database: "connected"`).
- [ ] Refresh nested SPA routes (`/pricing`, `/customer/billing`, `/admin/reports`) → `200` (no `404`).
- [ ] Complete Customer flow with Stripe test card `4242 4242 4242 4242` and verify webhook delivery `200`.
- [ ] Complete Admin flow: Analytics, Global Search, Churn Assessment, Gemini Draft, Approve & Test SMTP Email, CSV Export.
- [ ] Confirm unauthenticated `/api/admin/*` → `401`, customer JWT → `403`, invalid webhook signature → `400`, unauthorized Origin → `403`.
- [ ] Configure uptime monitoring (e.g., UptimeRobot / Better Stack) on `/api/health`.

