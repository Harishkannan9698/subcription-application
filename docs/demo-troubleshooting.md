# SubscribeBox — Demo Troubleshooting Guide

Practical steps for handling live demo issues honestly and calmly. **Never hide genuine errors from evaluators** — explain the root cause and show how the application handles it gracefully.

---

### 1. Backend Unavailable (`Network Error` / CORS / Offline)
- **Symptoms:** Login or dashboards show a connection error; `GET /api/health` fails.
- **Checks:**
  1. Confirm the backend server is running (`npm run server` locally, or Render service status online).
  2. Verify `VITE_API_BASE_URL` matches the exact backend URL ending in `/api` (no extra spaces).
  3. Verify `FRONTEND_URL` on the backend includes the exact frontend origin (e.g., `http://localhost:5173` or `https://your-app.vercel.app`).
- **Fallback during demo:** Open `GET /api/health` in a browser tab to show real diagnostic status.

### 2. MongoDB Connection Failure (`503` on `/api/health`)
- **Symptoms:** `/api/health` returns `503` with `database: "disconnected"`; API queries fail.
- **Checks:**
  1. Verify `MONGODB_URI` in `backend/.env` or Render env settings (check password URL-encoding for special characters).
  2. Check **MongoDB Atlas → Network Access** IP allowlist (ensure your current IP or `0.0.0.0/0` for dev testing is allowed).
  3. Restart the backend after fixing Atlas access.

### 3. Expired or Invalid JWT (`401`)
- **Symptoms:** Protected page redirects to `/login` after reload or click.
- **Why:** `JWT_EXPIRES_IN` (default `1d`) expired, or `JWT_SECRET` changed after restarting/redeploying.
- **Fix:** Log in again to receive a fresh token. You can point out to evaluators that automatic `401` cleanup in `api.js` is intended security behavior.

### 4. Stripe Checkout Failure (`503` / Stripe error)
- **Symptoms:** Clicking **Select Plan** shows *"Stripe Price ID is not configured"* or Stripe key error.
- **Checks:**
  1. Ensure `STRIPE_SECRET_KEY` starts with `sk_test_` (never `sk_live_`).
  2. Confirm all 6 `STRIPE_*_PRICE_ID` vars are set and match Test Mode recurring prices in Stripe Dashboard.
  3. Restart the backend after updating `.env`.

### 5. Stripe Webhook Delay (Trial/Subscription Not Updated Immediately)
- **Symptoms:** `/customer/subscription/success` shows pending/processing after checkout.
- **Why:** Checkout redirects finish before Stripe finishes delivering the signed webhook — and SubscribeBox intentionally waits for webhook confirmation rather than faking success.
- **Checks:**
  1. Locally: confirm `stripe listen --forward-to http://localhost:5000/api/stripe/webhook` is running and `STRIPE_WEBHOOK_SECRET` matches the CLI `whsec_...` secret.
  2. Deployed: check **Stripe Dashboard → Developers → Webhooks → Recent deliveries** for HTTP status (`200` vs `400`/`500`).
  3. Refresh `/customer/subscription` after the webhook shows `200`.

### 6. Gemini API Unavailable (`503`, `429`, `502`, `504`)
- **Symptoms:** Clicking **Generate Recommendation** shows rate-limit, timeout, or config error.
- **Checks:**
  1. Verify `GEMINI_API_KEY` is set and valid in `backend/.env` / Render (rotated key, not expired).
  2. Verify `GEMINI_MODEL` is supported (default `gemini-2.5-flash`).
  3. If `429 AI_RATE_LIMITED` hits on free tier, wait 30–60 seconds before retrying — meanwhile show an already-saved recommendation on `/admin/retention`.

### 7. SMTP Connection Failure (`503` / `502` on Send Email)
- **Symptoms:** Retention email fails to send; `EmailLog` records `deliveryStatus: "failed"`.
- **Checks:**
  1. Confirm `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM_ADDRESS`.
  2. For Gmail, ensure **2-Step Verification** is enabled and you used a **16-character App Password** (never your normal Gmail password).
  3. Use `/admin/emails` to show the **failed-email audit log** and **Retry** button once credentials are fixed — great proof of fault tolerance!

### 8. Empty Analytics Dashboard (`$0` MRR / Empty Charts)
- **Symptoms:** `/admin` shows `$0` MRR, `N/A` churn rate, or empty charts.
- **Why:** Zero hardcoded mock stats are used! Newly initialized databases have no paid subscriptions or `active` records yet (note: `trialing` subscriptions intentionally do **not** count toward MRR until billing starts).
- **Fix:** Complete at least one test checkout, verify Stripe sync, run a churn assessment, or expand the date filter (`90d` / `12m`).

### 9. CSV Download Failure (`413` / Blob Error)
- **Symptoms:** Export toast shows an error or no download triggers.
- **Checks:**
  1. If `413 EXPORT_LIMIT_EXCEEDED`, narrow the date/status filter below `5,000` rows.
  2. Check browser pop-up/download permissions.
  3. Confirm your admin session hasn't expired (`401`).

### 10. Deployment Cold Start (Render Free Tier)
- **Symptoms:** First API request after inactivity takes 30–60 seconds.
- **Mitigation:** Warm up the backend URL by opening `https://<your-render-domain>/api/health` 1–2 minutes before starting your presentation. Note `ENABLE_CHURN_CRON=false` is set intentionally in `render.yaml` for sleeping tiers; trigger `POST /api/admin/churn/run-assessment` manually on `/admin/churn` during the demo.

