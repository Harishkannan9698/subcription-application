# SubscribeBox — Core Business Logic Learning Guide

Deep dive into the 5 core workflows and their real edge cases in the SubscribeBox codebase.

---

## A. Subscription Workflow (`subscriptionController.js` + `stripeSyncService.js`)
1. **Plan Selection & Validation:** `planSelectionValidator` verifies `planId` (`starter`/`professional`/`enterprise`) and `billingInterval` (`month`/`year`). `resolveStripePriceId()` fetches the authoritative Stripe Price ID from `backend/config/env.js`.
2. **Duplicate Guard:** `createCheckoutSession()` blocks customers who already have a `trialing`, `active`, `past_due`, or `incomplete` subscription (`409 SUBSCRIPTION_ALREADY_EXISTS`).
3. **Stripe Customer:** `getOrCreateStripeCustomer()` reuses `user.stripeCustomerId` or creates one using idempotency key `subscribebox-customer-<userId>`.
4. **Trial & Checkout:** Creates Checkout Session with `subscription_data: { trial_period_days: 7 }` and embeds `{ userId, planId, billingInterval }` in metadata.
5. **Webhook Sync:** `handleStripeWebhook()` verifies raw-body signature, inserts `StripeEvent` (`status: 'processing'`), handles `checkout.session.completed`, `customer.subscription.created/updated/deleted`, and calls `syncSubscriptionFromStripe()`.
   - **Edge case handled:** Stripe moved `current_period_start`/`end` from subscription level to `items.data[0]` in newer API versions — `extractPeriodDates()` handles both!
   - **Edge case handled:** If a previous webhook run threw a transient `500` (`status: 'failed'`), retries atomically reclaim it (`failed` → `processing`) instead of dropping it forever.
   - **Edge case handled:** Plan changes during `trialing` use `proration_behavior: 'none'`; `active` plans use `'create_prorations'`.

## B. Invoice Workflow (`stripeSyncService.js` + `invoiceController.js`)
1. `syncInvoiceFromStripe()` retrieves full invoice details from Stripe if `customer` or `invoice_pdf` is missing.
2. **Out-of-order guard:** Status rank `{ draft: 1, open: 2, paid/void/uncollectible: 3 }` blocks late webhooks from regressing a terminal status.
3. **Ownership enforcement:** Customer endpoints (`GET /api/invoices/:invoiceId` & `/pdf`) compare `ownerId !== req.user.id` → `403 FORBIDDEN`.
4. **Safe PDF access:** Validates `new URL(url).protocol === 'https:'` before returning the Stripe-hosted PDF URL.

## C. Activity Tracking (`activityService.js` + `activityConstants.js`)
1. Server-side login logs `customer_login` **only on successful login** (never failed logins or page refreshes).
2. Frontend `useActivityTracking` sends standardized actions with an `eventId` so React Strict Mode double-mounts hit the sparse unique index `{ user, eventId }` and return `200 { duplicate: true }` harmlessly.
3. `sanitizeMetadata()` strips forbidden keys (`password`, `token`, `jwt`, `secret`, `card`, `cvc`, `apiKey`), limits to 10 keys, 160 chars per string, and 1 KB total.
4. `getDailyActivityAggregation()` groups by UTC calendar day and counts unique active customers with `$addToSet`.

## D. Churn Scoring (`churnScoringService.js`)
- **Rule 1 (`NO_LOGIN_7_DAYS`, `+30`):** Checks `now - lastLoginAt >= 7 * DAY_MS`. No timestamp → `0` points + `loginData: "MISSING"`.
- **Rule 2 (`FALLING_USAGE`, `+25`):** Compares meaningful usage (`FEATURE_USAGE_ACTIVITY_TYPES`, excluding logins) in last 7 days vs prior 7 days. Triggers **only** when `previousUsageCount > 0` AND `recentUsageCount < previousUsageCount * 0.5`.
  - **Edge case:** Exact 50% (e.g., `5` vs `10`) does **not** trigger. `previousUsageCount === 0` marks `usageData: "INSUFFICIENT"`.
- **Rule 3 (`FAILED_PAYMENT`, `+40`):** Triggers if `unresolvedFailedInvoices > 0` (`open`/`uncollectible`) OR `subscriptionStatus === 'past_due'`. Capped at **`+40` once** even with 5 failed invoices.
- **Range & Levels:** Clamped `[0, 95]` → `LOW` (`0–29`), `MEDIUM` (`30–59`), `HIGH` (`60–95`).
- **Eligibility:** `trialing`, `active`, `past_due` only.

## E. Gemini AI Retention Workflow (`customerContextService.js` + `geminiRetentionService.js` + `retentionController.js`)
1. **Context:** Reads `User`, `Subscription`, `ChurnRisk`, and latest 5 `Invoice` docs — explicitly omitting passwords, emails, tokens, Stripe IDs, and card numbers.
2. **Gemini Call:** Enforces `20000ms` timeout via `Promise.race`, `responseMimeType: 'application/json'`, strips markdown code fences, validates allowed enums/lengths.
3. **Repair & Error Safety:** If initial JSON fails parsing/validation, executes **1 controlled repair retry**; otherwise throws `502 AI_INVALID_OUTPUT`. Rate limits throw `429 AI_RATE_LIMITED`; API key is redacted from error strings.
4. **Human Approval Gate:** Saved as `status: 'pending'`. `POST /api/admin/retention/:id/send-email` rejects any draft where `status !== 'approved'` or `emailSent === true`, and sends **strictly to the `User` DB email** (never `req.body.email`).

