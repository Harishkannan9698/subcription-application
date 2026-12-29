# SubscribeBox — Database Design (MongoDB / Mongoose)

All schemas below reflect the exact Mongoose models implemented in `backend/models/`.

## Entity-Relationship Diagram

```mermaid
erDiagram
  USER ||--o{ SUBSCRIPTION : "owns"
  USER ||--o{ INVOICE : "billed"
  USER ||--o{ ACTIVITY : "generates"
  USER ||--o{ CHURN_RISK : "assessed_in"
  USER ||--o{ RETENTION_RECOMMENDATION : "receives"
  USER ||--o{ RETENTION_RECOMMENDATION : "reviews (admin)"
  USER ||--o{ EMAIL_LOG : "notified"

  SUBSCRIPTION ||--o{ INVOICE : "produces"
  SUBSCRIPTION ||--o{ CHURN_RISK : "evaluated_for"
  SUBSCRIPTION ||--o{ EMAIL_LOG : "referenced_by"

  CHURN_RISK ||--o{ RETENTION_RECOMMENDATION : "triggers"
  RETENTION_RECOMMENDATION ||--o| EMAIL_LOG : "sent_via"
  INVOICE ||--o{ EMAIL_LOG : "referenced_by"

  USER {
    ObjectId _id PK
    string name
    string email UK
    string password
    string role
    boolean isActive
    date lastLoginAt
    string stripeCustomerId
  }

  SUBSCRIPTION {
    ObjectId _id PK
    ObjectId user FK
    string stripeSubscriptionId UK
    string stripeCustomerId
    string stripePriceId
    string planId
    string billingInterval
    string status
    date trialEnd
    date currentPeriodEnd
    boolean cancelAtPeriodEnd
  }

  INVOICE {
    ObjectId _id PK
    ObjectId user FK
    ObjectId subscription FK
    string stripeInvoiceId UK
    string invoiceNumber
    number amountDue
    number amountPaid
    string currency
    string status
    date paidAt
  }

  STRIPE_EVENT {
    ObjectId _id PK
    string stripeEventId UK
    string type
    string status
    date processedAt
  }

  ACTIVITY {
    ObjectId _id PK
    ObjectId user FK
    string activityType
    string feature
    string action
    string description
    object metadata
    string eventId
    date timestamp
  }

  CHURN_RISK {
    ObjectId _id PK
    ObjectId user FK
    ObjectId subscription FK
    number riskScore
    string riskLevel
    boolean isLatest
    date assessmentDate
  }

  RETENTION_RECOMMENDATION {
    ObjectId _id PK
    ObjectId user FK
    ObjectId churnRisk FK
    number riskScore
    string riskLevel
    string recommendationType
    string status
    boolean emailSent
    ObjectId reviewedBy FK
    ObjectId emailLog FK
  }

  EMAIL_LOG {
    ObjectId _id PK
    ObjectId user FK
    string recipientEmail
    string emailType
    string deliveryStatus
    string idempotencyKey UK
    string messageId
    date sentAt
  }
```

---

## Collection Specifications

### 1. `User` (`backend/models/User.js`)
**Purpose:** Stores registered customer and admin accounts, hashed passwords, Stripe customer mapping, and notification preferences.

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `name` | `String` | Yes | Trimmed, 2–80 chars |
| `email` | `String` | Yes | Unique, lowercase, trimmed, regex-validated |
| `password` | `String` | Yes | Min 8 chars, `select: false`, bcrypt-hashed in `pre('save')` |
| `role` | `String` | No | Enum `['customer', 'admin']`, default `'customer'` |
| `isActive` | `Boolean` | No | Default `true` |
| `lastLoginAt` | `Date` | No | Default `null` |
| `stripeCustomerId` | `String` | No | Default `null`, sparse index |
| `notificationPreferences` | `Object` | No | `paymentEmailsEnabled` (true), `subscriptionEmailsEnabled` (true), `productUpdatesEnabled` (false) |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose `timestamps: true` |

**Indexes:** unique `email`, sparse `stripeCustomerId`.

---

### 2. `Subscription` (`backend/models/Subscription.js`)
**Purpose:** Application mirror of Stripe subscriptions (Stripe remains the billing source of truth).

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `user` | `ObjectId` → `User` | Yes | Indexed |
| `stripeCustomerId` | `String` | Yes | Indexed |
| `stripeSubscriptionId` | `String` | Yes | Unique |
| `stripePriceId` | `String` | Yes | Backend-resolved recurring Stripe Price ID |
| `planId` | `String` | Yes | Enum `['starter', 'professional', 'enterprise']` |
| `billingInterval` | `String` | Yes | Enum `['month', 'year']` |
| `status` | `String` | Yes | Enum `['trialing', 'active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused']`, indexed |
| `trialStart`, `trialEnd` | `Date` | No | Default `null` |
| `currentPeriodStart`, `currentPeriodEnd` | `Date` | No | Default `null` |
| `cancelAtPeriodEnd` | `Boolean` | No | Default `false` |
| `canceledAt` | `Date` | No | Default `null` |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose `timestamps: true` |

**Indexes:** `user`, `stripeCustomerId`, unique `stripeSubscriptionId`, `status`.

---

### 3. `Invoice` (`backend/models/Invoice.js`)
**Purpose:** Stores real Stripe-synchronized invoices for billing history, churn payment checks, revenue analytics, and CSV exports.

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `user` | `ObjectId` → `User` | Yes | Indexed |
| `subscription` | `ObjectId` → `Subscription` | No | Default `null`, indexed |
| `stripeInvoiceId` | `String` | Yes | Unique |
| `invoiceNumber` | `String` | No | Default `null`, indexed |
| `amountDue` | `Number` | Yes | Default `0` (decimal currency units, e.g., USD dollars) |
| `amountPaid` | `Number` | Yes | Default `0` |
| `currency` | `String` | No | Lowercase, default `'usd'` |
| `status` | `String` | No | Enum `['draft', 'open', 'paid', 'void', 'uncollectible']`, default `'open'`, indexed |
| `hostedInvoiceUrl` | `String` | No | Stripe-hosted invoice URL |
| `invoicePdfUrl` | `String` | No | Stripe-hosted PDF URL |
| `billingReason` | `String` | No | e.g., `subscription_cycle` |
| `periodStart`, `periodEnd`, `paidAt` | `Date` | No | Default `null` |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose `timestamps: true` |

**Indexes:** unique `stripeInvoiceId`, `user`, `subscription`, `invoiceNumber`, `status`, `{ user: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`, `{ currency: 1, status: 1 }`.

---

### 4. `StripeEvent` (`backend/models/StripeEvent.js`)
**Purpose:** Ensures idempotent Stripe webhook processing while allowing failed events to be safely reclaimed on retry.

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `stripeEventId` | `String` | Yes | Unique |
| `type` | `String` | Yes | Stripe event type (e.g., `invoice.paid`) |
| `status` | `String` | No | Enum `['processing', 'processed', 'failed']`, default `'processing'` |
| `processedAt` | `Date` | No | Default `null` |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose `timestamps: true` |

**Indexes:** unique `stripeEventId`.

---

### 5. `Activity` (`backend/models/Activity.js`)
**Purpose:** Stores deduplicated, sanitized customer login and feature-usage events for dashboards and churn analysis.

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `user` | `ObjectId` → `User` | Yes | Indexed |
| `activityType` | `String` | Yes | Enum `['login', 'page_view', 'feature_used', 'subscription_action', 'invoice_action', 'account_action']` |
| `feature` | `String` | Yes | Enum `['authentication', 'dashboard', 'subscription', 'billing', 'invoices', 'profile', 'settings', 'pricing']` |
| `action` | `String` | No | Max 80 chars, indexed |
| `description` | `String` | Yes | Max 240 chars |
| `metadata` | `Mixed` | No | Sanitized JSON object, max 1 KB (sensitive keys stripped) |
| `eventId` | `String` | No | Max 120 chars, optional client deduplication ID |
| `timestamp` | `Date` | No | Default `Date.now`, indexed (`timestamps: false`) |

**Indexes:** `{ user: 1, timestamp: -1 }`, `{ user: 1, activityType: 1, timestamp: -1 }`, `{ activityType: 1, timestamp: -1 }`, `{ feature: 1, timestamp: -1 }`, unique sparse `{ user: 1, eventId: 1 }`.

---

### 6. `ChurnRisk` (`backend/models/ChurnRisk.js`)
**Purpose:** Stores deterministic rule-based churn risk assessments (latest snapshot + full history).

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `user` | `ObjectId` → `User` | Yes | Indexed |
| `subscription` | `ObjectId` → `Subscription` | No | Default `null` |
| `planId`, `subscriptionStatus` | `String` | No | Snapshot at assessment time |
| `riskScore` | `Number` | Yes | Min `0`, max `95`, indexed |
| `riskLevel` | `String` | Yes | Enum `['LOW', 'MEDIUM', 'HIGH']`, indexed |
| `triggeredRules` | `[String]` | No | e.g., `NO_LOGIN_7_DAYS`, `FALLING_USAGE`, `FAILED_PAYMENT` |
| `loginRisk`, `usageRisk`, `paymentRisk` | `FactorSubdoc` | Yes | `{ points, triggered, reason, dataStatus }` |
| `previousUsageCount`, `recentUsageCount`, `unresolvedFailedInvoices` | `Number` | No | Default `0` |
| `lastLoginAt` | `Date` | No | Default `null` |
| `assessmentDate` | `Date` | No | Default `Date.now`, indexed |
| `dataQuality` | `Object` | No | `{ loginData, usageData, paymentData }` (`AVAILABLE` / `INSUFFICIENT` / `MISSING`) |
| `isLatest` | `Boolean` | No | Default `true`, indexed |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose `timestamps: true` |

**Indexes:** partial unique `{ user: 1, isLatest: 1 }` where `isLatest: true`, `{ user: 1, assessmentDate: -1 }`, `{ isLatest: 1, riskLevel: 1, riskScore: -1 }`.

---

### 7. `RetentionRecommendation` (`backend/models/RetentionRecommendation.js`)
**Purpose:** Stores Gemini-drafted retention strategies, human review decisions, and email dispatch links.

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `user` | `ObjectId` → `User` | Yes | Indexed |
| `churnRisk` | `ObjectId` → `ChurnRisk` | Yes | Indexed |
| `riskScore` | `Number` | Yes | Snapshot `0–95` (never modified by Gemini) |
| `riskLevel` | `String` | Yes | Enum `['LOW', 'MEDIUM', 'HIGH']`, indexed |
| `customerContext` | `Mixed` | No | PII-minimized context sent to Gemini |
| `recommendationType` | `String` | Yes | Enum `['engagement', 'payment_recovery', 'usage_reactivation', 'loyalty', 'subscription_retention']` |
| `suggestedStrategy` | `String` | Yes | Max 600 chars |
| `reason` | `String` | No | Max 600 chars |
| `suggestedOffer` | `Object` | No | `{ type: enum, description: max 300 chars }` |
| `subject` | `String` | Yes | Max 140 chars |
| `generatedMessage` | `String` | Yes | Max 2000 chars |
| `adminNextAction` | `String` | No | Max 400 chars |
| `status` | `String` | No | Enum `['pending', 'approved', 'rejected', 'edited']`, default `'pending'` |
| `adminNotes` | `String` | No | Max 1000 chars |
| `modelUsed` | `String` | No | e.g., `gemini-2.5-flash` |
| `generatedAt`, `reviewedAt` | `Date` | No | Timestamps |
| `reviewedBy` | `ObjectId` → `User` | No | Admin reviewer |
| `emailSent`, `emailSentAt`, `emailLog` | `Boolean`/`Date`/`ObjectId` | No | Dispatch tracking linked to `EmailLog` |

**Indexes:** `{ user: 1, generatedAt: -1 }`, `{ status: 1, generatedAt: -1 }`, `{ riskLevel: 1, generatedAt: -1 }`, `{ recommendationType: 1, generatedAt: -1 }`.

---

### 8. `EmailLog` (`backend/models/EmailLog.js`)
**Purpose:** Tracks SMTP acceptance/failure history and prevents duplicate retention/webhook emails.

| Field | Type | Required | Notes / Constraints |
| --- | --- | --- | --- |
| `user` | `ObjectId` → `User` | No | Indexed |
| `recipientEmail` | `String` | Yes | Lowercase, trimmed, indexed |
| `subject` | `String` | Yes | Max 200 chars |
| `emailType` | `String` | Yes | Enum `['retention', 'payment_failed', 'payment_success', 'subscription_created', 'subscription_canceled', 'subscription_renewed']` |
| `relatedRecommendation` | `ObjectId` → `RetentionRecommendation` | No | Indexed |
| `relatedInvoice` | `ObjectId` → `Invoice` | No | Default `null` |
| `relatedSubscription` | `ObjectId` → `Subscription` | No | Default `null` |
| `deliveryStatus` | `String` | No | Enum `['queued', 'sending', 'sent', 'failed']`, default `'queued'` |
| `idempotencyKey` | `String` | No | Unique sparse index (prevents duplicate sends) |
| `textBody` / `htmlBody` | `String` | No | Saved for failed-email retry (max 4 KB / 20 KB) |
| `messageId` | `String` | No | SMTP server message ID |
| `errorMessage` | `String` | No | Sanitized error (max 500 chars) |
| `retryCount` | `Number` | No | Default `0` |
| `sentAt` | `Date` | No | Default `null` |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose `timestamps: true` |

**Indexes:** `{ user: 1, createdAt: -1 }`, `{ emailType: 1, deliveryStatus: 1, createdAt: -1 }`, `{ deliveryStatus: 1, createdAt: -1 }`, unique sparse `idempotencyKey`.

