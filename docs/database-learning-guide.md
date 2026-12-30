# SubscribeBox — Database Learning Guide (All 9 Actual Models)

Every model currently defined in `backend/models/` is documented below. *(Note: `Notification` was added in Step 16 alongside the 8 core models.)*

---

## 1. Quick Relationship Summary
```text
User (1) ──< (M) Subscription (1) ──< (M) Invoice
User (1) ──< (M) Invoice
User (1) ──< (M) Activity
User (1) ──< (M) ChurnRisk ──< (M) RetentionRecommendation ── (0..1) EmailLog
User (1) ──< (M) EmailLog
User (1) ──< (M) Notification
StripeEvent  (standalone webhook idempotency log keyed by stripeEventId)
```

---

## 2. Model-by-Model Guide

### 1. `User` ([User.js](../backend/models/User.js))
- **Purpose:** Customer and admin identities, password hashes, Stripe customer link, onboarding state, email preferences.
- **Key Fields:** `name` (String, req, 2–80), `email` (String, req, unique, lowercase), `password` (String, req, min 8, `select: false`, bcrypt-hashed), `role` (`customer`|`admin`), `isActive` (Boolean), `lastLoginAt` (Date), `stripeCustomerId` (String, sparse), `notificationPreferences` (Object), `onboardingCompleted` (Boolean, default `false`), `onboardingCompletedAt` (Date).
- **Indexes:** unique `email`, sparse `stripeCustomerId`.

### 2. `Subscription` ([Subscription.js](../backend/models/Subscription.js))
- **Purpose:** Mirror of Stripe subscription state (Stripe is source of truth).
- **Key Fields:** `user` (ref `User`, req), `stripeCustomerId` (req), `stripeSubscriptionId` (req, unique), `stripePriceId` (req), `planId` (`starter`|`professional`|`enterprise`), `billingInterval` (`month`|`year`), `status` (`trialing`|`active`|`past_due`|`canceled`|`incomplete`|`incomplete_expired`|`unpaid`|`paused`), `trialStart`, `trialEnd`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `canceledAt`.
- **Indexes:** `user`, `stripeCustomerId`, unique `stripeSubscriptionId`, `status`.

### 3. `Invoice` ([Invoice.js](../backend/models/Invoice.js))
- **Purpose:** Real Stripe-synchronized invoices for billing history, churn payment checks, revenue analytics, and CSV exports.
- **Key Fields:** `user` (ref `User`, req), `subscription` (ref `Subscription`), `stripeInvoiceId` (req, unique), `invoiceNumber`, `amountDue`, `amountPaid`, `currency` (lowercase, default `'usd'`), `status` (`draft`|`open`|`paid`|`void`|`uncollectible`), `hostedInvoiceUrl`, `invoicePdfUrl`, `billingReason`, `periodStart`, `periodEnd`, `paidAt`.
- **Indexes:** unique `stripeInvoiceId`, `user`, `subscription`, `invoiceNumber`, `status`, `{ user: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`, `{ currency: 1, status: 1 }`.

### 4. `StripeEvent` ([StripeEvent.js](../backend/models/StripeEvent.js))
- **Purpose:** Prevents duplicate processing of retried Stripe webhooks while allowing previously `failed` attempts to be reclaimed.
- **Key Fields:** `stripeEventId` (req, unique), `type` (req), `status` (`processing`|`processed`|`failed`), `processedAt`.
- **Indexes:** unique `stripeEventId`.

### 5. `Activity` ([Activity.js](../backend/models/Activity.js))
- **Purpose:** Stores login and feature-usage events for dashboards and churn scoring.
- **Key Fields:** `user` (ref `User`, req), `activityType` (enum), `feature` (enum), `action`, `description` (req), `metadata` (Mixed, sanitized, max 1 KB), `eventId` (optional dedupe ID), `timestamp` (`timestamps: false`).
- **Indexes:** `{ user: 1, timestamp: -1 }`, `{ user: 1, activityType: 1, timestamp: -1 }`, `{ activityType: 1, timestamp: -1 }`, `{ feature: 1, timestamp: -1 }`, unique sparse `{ user: 1, eventId: 1 }`.

### 6. `ChurnRisk` ([ChurnRisk.js](../backend/models/ChurnRisk.js))
- **Purpose:** Stores deterministic churn assessments (one latest + full history per customer).
- **Key Fields:** `user` (ref `User`, req), `subscription` (ref `Subscription`), `planId`, `subscriptionStatus`, `riskScore` (`0–95`, req), `riskLevel` (`LOW`|`MEDIUM`|`HIGH`, req), `triggeredRules` (`[String]`), `loginRisk`/`usageRisk`/`paymentRisk` (`{ points, triggered, reason, dataStatus }`), `previousUsageCount`, `recentUsageCount`, `unresolvedFailedInvoices`, `lastLoginAt`, `assessmentDate`, `dataQuality`, `isLatest`.
- **Indexes:** partial unique `{ user: 1, isLatest: 1 }` where `isLatest: true`, `{ user: 1, assessmentDate: -1 }`, `{ isLatest: 1, riskLevel: 1, riskScore: -1 }`.

### 7. `RetentionRecommendation` ([RetentionRecommendation.js](../backend/models/RetentionRecommendation.js))
- **Purpose:** Stores Gemini-drafted retention recommendations, admin review decisions, and email link.
- **Key Fields:** `user` (ref `User`), `churnRisk` (ref `ChurnRisk`), `riskScore`, `riskLevel`, `customerContext`, `recommendationType`, `suggestedStrategy`, `reason`, `suggestedOffer`, `subject`, `generatedMessage`, `adminNextAction`, `status` (`pending`|`approved`|`rejected`|`edited`), `adminNotes`, `modelUsed`, `generatedAt`, `reviewedAt`, `reviewedBy` (ref `User`), `emailSent`, `emailSentAt`, `emailLog` (ref `EmailLog`).
- **Indexes:** `{ user: 1, generatedAt: -1 }`, `{ status: 1, generatedAt: -1 }`, `{ riskLevel: 1, generatedAt: -1 }`, `{ recommendationType: 1, generatedAt: -1 }`.

### 8. `EmailLog` ([EmailLog.js](../backend/models/EmailLog.js))
- **Purpose:** SMTP acceptance/failure audit trail, duplicate prevention, and capped manual retry content (`MAX_EMAIL_RETRIES = 3`).
- **Key Fields:** `user` (ref `User`), `recipientEmail`, `subject`, `emailType` (enum), `relatedRecommendation`, `relatedInvoice`, `relatedSubscription`, `deliveryStatus` (`queued`|`sending`|`sent`|`failed`), `idempotencyKey`, `textBody` (max 4 KB), `htmlBody` (max 20 KB), `messageId`, `errorMessage`, `retryCount`, `sentAt`.
- **Indexes:** `{ user: 1, createdAt: -1 }`, `{ emailType: 1, deliveryStatus: 1, createdAt: -1 }`, `{ deliveryStatus: 1, createdAt: -1 }`, unique sparse `idempotencyKey`.

### 9. `Notification` ([Notification.js](../backend/models/Notification.js))
- **Purpose:** User-isolated in-app notifications triggered by real Stripe webhooks and admin retention approvals.
- **Key Fields:** `user` (ref `User`, req), `type` (`trial_ending`|`payment_succeeded`|`payment_failed`|`subscription_canceled`|`subscription_renewed`|`retention_approved`), `title`, `message`, `link`, `isRead` (default `false`), `readAt`, `idempotencyKey`.
- **Indexes:** `{ user: 1, isRead: 1, createdAt: -1 }`, `{ user: 1, createdAt: -1 }`, unique sparse `idempotencyKey`.

