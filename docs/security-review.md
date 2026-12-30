# SubscribeBox — Security Review (Step 17)

This review documents the actual security controls verified in the codebase, issues found and fixed, and remaining risks. **It is not a formal security certification.**

---

## Findings & Classification

| ID | Area | Severity | Finding | Status |
| --- | --- | --- | --- | --- |
| SEC-01 | Logging & Observability | Medium | Unstructured `console.error` calls lacked correlation IDs and centralized secret-redaction helpers. | **Fixed** (`utils/logger.js`, `requestIdMiddleware.js`, `errorMiddleware.js`) |
| SEC-02 | External Resilience | Medium | Stripe client lacked explicit request timeout / bounded network retries. | **Fixed** (`timeout: 15000`, `maxNetworkRetries: 2` in `config/stripe.js`) |
| SEC-03 | Background / Retry Loops | Medium | Manual failed-email retry lacked a maximum retry cap. | **Fixed** (`MAX_EMAIL_RETRIES = 3`, returns `429 MAX_RETRIES_REACHED`) |
| SEC-04 | Secret Exposure (Prior Chat) | High | An API key starting with `AQ.Ab8RN6...` was pasted in chat during Step 5 (never committed or written to disk). | **Requires manual action** (rotate key before live deployment) |
| SEC-05 | Token Storage | Medium | Bearer JWT stored in `localStorage` is readable by JS if an XSS flaw ever occurred. | **Partially fixed** (trade-off documented; React auto-escaping + HTML-escaped templates mitigate XSS; `HttpOnly` cookie refresh-token migration deferred to avoid breaking architecture) |
| SEC-06 | Logout Revocation | Low | Stateless JWT logout removes token client-side; stolen tokens remain valid until expiry (`JWT_EXPIRES_IN`, default `1d`). | **Requires manual action** (add denylist/refresh-token store for instant revocation) |

---

## Verified Security Controls
- **Auth & Passwords:** `bcryptjs` (10 rounds), `select: false` password hash, `toSafeObject()` stripping, public signup hardcoded to `role: 'customer'`, `isActive` checked on login AND every protected request.
- **Authorization & Isolation:** Strict `authorizeRoles('admin')` on all `/api/admin/*` endpoints; ownership checks on `/api/invoices/:id`, `/api/invoices/:id/pdf`, and `/api/notifications/:id/read`.
- **API Protections:** `trust proxy`, `helmet()`, `x-powered-by` disabled, multi-origin CORS allowlist, `100kb` body cap, `authRateLimiter` (`25/15m`), `apiRateLimiter` (`300/15m`, skips health probes), regex escaping in search/filters, pagination caps (`≤50`).
- **Stripe Safety:** `sk_live_*` explicitly rejected, backend Price ID resolution, raw-body signature validation on both `/api/stripe/webhook` and `/api/webhooks/stripe`, idempotent `StripeEvent` processing with failed-event retry reclamation.
- **Data Output Safety:** HTML escaping + `javascript:` URL blocking in email templates; spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`) and streaming row caps (`5,000`) on CSV exports.
- **No File Upload Surface:** SubscribeBox does not accept user file uploads.

## Remaining Risks
- No automated penetration test, WAF, or SIEM is deployed yet.
- Refresh-token rotation and server-side JWT revocation are not implemented.
- In-process locks (`churnScoringJob`, `inFlightEmailSends`, `inFlightUsers`) protect a single Node instance only; multi-instance deployments need Redis or MongoDB distributed locks.

