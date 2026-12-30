# SubscribeBox — Practical Debugging Guide

Diagnose the 12 most common issues using **Symptoms → Causes → Where to Inspect → How to Debug → Safe Fix**.

---

1. **Frontend does not start**
   - *Symptoms:* `npm run client` exits or shows port/module error.
   - *Causes:* Missing `frontend/node_modules`, Node < 20, port `5173` busy.
   - *Inspect:* Terminal output, `frontend/package.json`.
   - *Debug:* Run `node -v`; run `npm --prefix frontend run dev`.
   - *Fix:* Run `npm --prefix frontend install` or close process using port `5173`.

2. **Backend does not start**
   - *Symptoms:* `EADDRINUSE`, syntax error, or immediate exit `1` in prod.
   - *Causes:* Port `5000` busy, missing `MONGODB_URI`/`JWT_SECRET`/`FRONTEND_URL` when `NODE_ENV=production`.
   - *Inspect:* Startup stderr logs (`[CONFIG]`, `[SERVER]`), `backend/config/env.js`.
   - *Debug:* Check `NODE_ENV` and `backend/.env` variable names against `backend/.env.example`.
   - *Fix:* Stop duplicate server process or populate missing env variables (never hardcode secrets).

3. **MongoDB connection failure**
   - *Symptoms:* `/api/health/ready` returns `503` (`database: "disconnected"`).
   - *Causes:* Wrong `MONGODB_URI`, unescaped special char in password, Atlas IP blocklist.
   - *Inspect:* `backend/config/db.js` JSON logs (`"category":"database"`).
   - *Debug:* Open Atlas → Network Access & Database Access.
   - *Fix:* URL-encode password characters, allow your IP, restart backend.

4. **JWT authentication failure (`401`)**
   - *Symptoms:* Redirects to `/login` on protected routes.
   - *Causes:* Expired token, `JWT_SECRET` rotated, missing `Bearer ` prefix, inactive account (`403`).
   - *Inspect:* Browser DevTools → Network → Request Headers & response `error.code` (`TOKEN_EXPIRED` vs `INVALID_TOKEN`).
   - *Debug:* Inspect `backend/middleware/authMiddleware.js`.
   - *Fix:* Log in again for a fresh token; ensure `User.isActive === true`.

5. **CORS error (`403 CORS_ORIGIN_DENIED`)**
   - *Symptoms:* Browser console blocks API call; works in curl/Postman.
   - *Causes:* Frontend origin not listed in `FRONTEND_URL`.
   - *Inspect:* `backend/app.js`, Render `FRONTEND_URL` env var.
   - *Debug:* Compare exact `Origin` header (`https://...` without extra spaces) vs `env.frontendOrigins`.
   - *Fix:* Add exact frontend origin (comma-separated for multiple) and restart backend.

6. **Stripe Checkout failure (`503` / `StripeError`)**
   - *Symptoms:* Checkout button shows config error.
   - *Causes:* Missing `sk_test_...`, `sk_live_...` rejected, missing `STRIPE_*_PRICE_ID`.
   - *Inspect:* `backend/config/stripe.js`, `backend/config/plans.js`.
   - *Debug:* Check `GET /api/subscriptions/plans` (`intervals.month.configured: true`).
   - *Fix:* Copy correct Test Mode recurring `price_...` IDs into `backend/.env` and restart.

7. **Stripe webhook signature failure (`400 INVALID_WEBHOOK_SIGNATURE`)**
   - *Symptoms:* Stripe shows `400` in webhook deliveries.
   - *Causes:* Wrong `STRIPE_WEBHOOK_SECRET`, `express.json()` mounted before webhook route.
   - *Inspect:* `backend/app.js` line order, `backend/controllers/stripeWebhookController.js`.
   - *Debug:* Verify `Buffer.isBuffer(req.body)` and compare `whsec_...` from Stripe CLI/Dashboard.
   - *Fix:* Keep `express.raw` **before** `express.json` and update signing secret.

8. **Invoice not appearing on `/customer/billing`**
   - *Symptoms:* Table empty after test checkout.
   - *Causes:* Webhook not forwarded/delivered, trial hasn't generated a paid invoice yet, or user mismatch.
   - *Inspect:* Stripe CLI terminal / Dashboard Deliveries, `StripeEvent` collection in Atlas.
   - *Debug:* Look up event ID in `StripeEvent` (`processed` vs `failed`).
   - *Fix:* Ensure webhook endpoint is reachable and replay the event from Stripe Dashboard.

9. **Gemini API failure (`503`, `429`, `502`, `504`)**
   - *Symptoms:* Generate button displays error toast.
   - *Causes:* Missing/invalid `GEMINI_API_KEY`, free-tier rate limit, timeout > 20s, malformed JSON twice.
   - *Inspect:* `backend/config/gemini.js`, `backend/services/geminiRetentionService.js`.
   - *Debug:* Check HTTP status code returned (`429` vs `502` vs `503` vs `504`).
   - *Fix:* Rotate/set valid key, wait 60s for `429`, retry once.

10. **SMTP failure (`502`/`503`)**
    - *Symptoms:* Email shows `failed` on `/admin/emails`.
    - *Causes:* Using normal Gmail password instead of App Password, wrong port/TLS (`587`/`false` vs `465`/`true`).
    - *Inspect:* `GET /api/admin/emails/smtp-status`, `EmailLog.errorMessage`.
    - *Debug:* Verify credentials safely (never log passwords).
    - *Fix:* Generate Google App Password or test with Mailtrap; retry up to `3` times.

11. **Churn job not executing automatically**
    - *Symptoms:* `lastRunSummary` stays null overnight.
    - *Causes:* `ENABLE_CHURN_CRON=false` (default on Render Blueprint), sleeping free tier, invalid cron string.
    - *Inspect:* `backend/jobs/churnScoringJob.js`, `GET /api/admin/churn/summary` (`jobStatus`).
    - *Debug:* Check logs for `"category":"churn_job"`.
    - *Fix:* Run manually on `/admin/churn` or configure external scheduler calling `POST /api/admin/churn/run-assessment`.

12. **Deployment env variable errors**
    - *Symptoms:* Production build calls empty base URL or Render exits `1`.
    - *Causes:* Missing `VITE_API_BASE_URL` at Vercel build time, missing Render `sync: false` vars.
    - *Inspect:* Vercel Build Logs, Render Runtime Logs (`[CONFIG]`).
    - *Debug:* Remember Vite embeds `VITE_*` **at build time** — redeploy frontend after changing them!
    - *Fix:* Set missing variables in platform dashboard and trigger a fresh deploy.

