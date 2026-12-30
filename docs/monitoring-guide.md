# SubscribeBox — Production Monitoring Guide

## 1. Health & Readiness Endpoints (Public, Excluded from Rate Limiter)

| Endpoint | Purpose | Healthy | Unhealthy |
| --- | --- | --- | --- |
| `GET /api/health/live` | Liveness probe (process alive) | `200 { status: "alive", uptimeSeconds }` | Process down / unreachable |
| `GET /api/health/ready` | Readiness probe (DB connected) | `200 { status: "ready", database: "connected" }` | `503 { status: "not_ready" }` |
| `GET /api/health` | Combined safe status | `200` with uptime & environment | `503` degraded |

*Use `/api/health/ready` or `/api/health` in Render (`healthCheckPath`) so traffic is not routed before MongoDB connects.*

## 2. Structured Logs & Request Correlation
- Every HTTP request receives an `X-Request-Id` response header ([requestIdMiddleware.js](../backend/middleware/requestIdMiddleware.js)).
- Server errors (`5xx`), database lifecycle events (`connected`, `reconnected`, `disconnected`, `error`), and churn job executions emit single-line JSON logs via [logger.js](../backend/utils/logger.js).
- **Redacted automatically:** `password`, `token`, `jwt`, `secret`, `authorization`, `cookie`, `card`, `cvc`, `apiKey`, `smtpPassword`, `mongodb+srv://...` credentials, `Bearer ...`, `sk_test_...`/`sk_live_...`, and `whsec_...`.
- On `5xx` responses in production, clients receive a safe generic message plus `error.requestId` so support/admins can locate the matching server log without exposing stack traces.

## 3. External Service Timeouts & Degradation
| Service | Timeout / Limit | Failure Behavior |
| --- | --- | --- |
| **MongoDB Atlas** | `serverSelectionTimeoutMS: 5000`, `connectTimeoutMS: 10000`, `socketTimeoutMS: 20000`, `maxPoolSize: 10` | `/api/health/ready` returns `503`; prod startup exits `1` |
| **Stripe SDK** | `timeout: 15000`, `maxNetworkRetries: 2` | Returns structured `502`/`503` Stripe error |
| **Gemini API** | `20000ms` timeout, max 1 JSON repair attempt | Returns `504 AI_TIMEOUT`, `429 AI_RATE_LIMITED`, or `502 AI_INVALID_OUTPUT` |
| **SMTP (Nodemailer)** | `connectionTimeout: 10000`, `greetingTimeout: 10000`, `socketTimeout: 15000`, `MAX_EMAIL_RETRIES: 3` | Logs `failed` in `EmailLog`; never rolls back Stripe sync |

## 4. Recommended External Monitors (After Deployment)
- Configure UptimeRobot / Better Stack to ping `https://<your-render-domain>/api/health` every 5 minutes.
- Monitor Render logs for `"level":"error"` and `"category":"churn_job"` summaries.
- Monitor **Stripe Dashboard → Webhooks** for failed delivery spikes.

