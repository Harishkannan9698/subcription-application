# SubscribeBox — Incident Response Playbook

Practical response steps for common production incidents.

## Severity Levels
- **SEV-1 (Critical):** API/DB completely down, confirmed secret leak, or unauthorized admin access.
- **SEV-2 (High):** Stripe webhook failures, payment sync lag, or repeated `5xx` errors.
- **SEV-3 (Medium):** Gemini API quota exhaustion, SMTP outages, or missed cron run.

## 1. Suspected API Key / Secret Leak (SEV-1)
1. **Immediately revoke and rotate** the exposed key in Stripe / Google AI Studio / SMTP / MongoDB Atlas / `JWT_SECRET`.
2. Update rotated values in Render environment variables and redeploy.
3. Review recent provider audit logs (Stripe events, Atlas access logs, Gemini usage).
4. Note: removing a secret from a latest Git commit does **not** erase it from Git history — always rotate first.

## 2. Database Outage (`503` on `/api/health/ready`) (SEV-1)
1. Check MongoDB Atlas cluster status and Network Access IP allowlist.
2. Search Render logs for `"category":"database"` using `X-Request-Id`.
3. Once connectivity returns, confirm Mongoose logs `MongoDB reconnected.` and `/api/health/ready` returns `200`.

## 3. Stripe Webhook Delivery Failures (SEV-2)
1. Check **Stripe Dashboard → Developers → Webhooks → Recent deliveries**.
2. Confirm `STRIPE_WEBHOOK_SECRET` matches the endpoint signing secret (`400` indicates signature mismatch or parsed body).
3. For transient `500` errors, Stripe retries automatically and SubscribeBox safely reclaims `status: "failed"` `StripeEvent` records.

## 4. Gemini / SMTP Outage (SEV-3)
- **Gemini:** App returns `429`/`502`/`504` safely without affecting billing or churn scores. Retry after rate-limit cooldown.
- **SMTP:** Failed messages are recorded in `EmailLog` (capped at `3` manual retries via `/admin/emails`). Stripe webhook sync is never blocked by SMTP outages.

## 5. Post-Incident Review
Record: incident timestamp, `requestId`s, root cause, affected users (count only — no secrets in notes), fix deployed, and preventive action.

