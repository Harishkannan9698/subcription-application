# SubscribeBox — Project Architecture Flows

Complete visual overview of how SubscribeBox components interact. For detailed model schemas and endpoint contracts, see [database-design.md](database-design.md) and [api-documentation.md](api-documentation.md).

## 1. System Architecture
```mermaid
flowchart TB
  subgraph FE["Frontend (React 19 + Vite 6 + Vercel)"]
    Pub["Public & Auth Pages"]
    Cust["Customer Portal (Lazy Chunks)"]
    Adm["Admin Console (Lazy Chunks)"]
    API_CL["Axios Client (Bearer JWT + 401 Handler)"]
    Pub --> API_CL
    Cust --> API_CL
    Adm --> API_CL
  end

  subgraph BE["Backend API (Node.js + Express 4 + Render)"]
    MID["Request-ID + Helmet + CORS + Rate Limiters"]
    WH["express.raw Stripe Webhook Handler"]
    AUTH["authenticate + authorizeRoles"]
    SVC["Services: Sync, Activity, Churn, Gemini, Email, Analytics, Reports, Notifications"]
    JOB["node-cron Churn Job (optional)"]
    MID --> WH
    MID --> AUTH
    AUTH --> SVC
    JOB --> SVC
  end

  DB[("MongoDB Atlas (9 Mongoose Models)")]
  ST["Stripe API & Webhooks (Test Mode)"]
  GM["Google Gemini API (@google/genai)"]
  SM["SMTP Server (Nodemailer)"]

  API_CL -- "HTTPS JSON / CSV Stream" --> MID
  ST -- "Signed Webhook POST" --> WH
  SVC --> DB
  SVC --> ST
  SVC --> GM
  SVC --> SM
```

## 2. Customer Request Flow
```mermaid
flowchart LR
  C["Customer Browser"] --> R["ProtectedRoute + RoleBasedRoute('customer')"]
  R --> L["CustomerLayout (Skip Link + NotificationCenter)"]
  L --> API["Axios Bearer JWT"]
  API --> MW["authenticate (reloads live User) + authorizeRoles('customer')"]
  MW --> CTRL["Customer Controllers (own userId only)"]
  CTRL --> DB[("MongoDB")]
```

## 3. Admin Request Flow
```mermaid
flowchart LR
  A["Admin Browser"] --> R["ProtectedRoute + RoleBasedRoute('admin')"]
  R --> L["AdminLayout (GlobalSearchModal + NotificationCenter)"]
  L --> API["Axios Bearer JWT"]
  API --> MW["authenticate + authorizeRoles('admin')"]
  MW --> CTRL["Admin APIs (Analytics, Search, Churn, AI, Emails, Reports)"]
  CTRL --> DB[("MongoDB")]
```

## 4. Stripe Payment & Webhook Flow
```mermaid
sequenceDiagram
  actor Cust as Customer
  participant FE as React UI
  participant BE as Express API
  participant ST as Stripe (Test Mode)
  participant DB as MongoDB

  Cust->>FE: Select Plan (month/year)
  FE->>BE: POST /api/subscriptions/checkout
  BE->>BE: Resolve authoritative Price ID
  BE->>ST: Create Checkout Session (trial_period_days: 7)
  ST-->>FE: Hosted Checkout URL
  Cust->>ST: Enter test card (4242...)
  ST-->>FE: Redirect /customer/subscription/success
  FE->>BE: Poll GET /api/subscriptions/my-subscription
  ST->>BE: POST /api/stripe/webhook (raw body + signature)
  BE->>BE: Verify HMAC signature & claim StripeEvent
  BE->>DB: Upsert Subscription, Invoice & Notification
  BE-->>ST: 200 { received: true }
```

## 5. Churn Assessment Flow
```mermaid
flowchart LR
  T["node-cron OR POST /api/admin/churn/run-assessment"] --> LK["Overlap Lock (in-process)"]
  LK --> EL["Eligible Customers (trialing, active, past_due)"]
  EL --> R1["Rule 1: No login >= 7d (+30)"]
  EL --> R2["Rule 2: Usage < 50% prior 7d (+25)"]
  EL --> R3["Rule 3: Unresolved failed payment (+40 once)"]
  R1 --> SC["Total Score (0-95) + DataQuality Flags"]
  R2 --> SC
  R3 --> SC
  SC --> DB[("ChurnRisk (isLatest: true + history)")]
```

## 6. AI Retention Recommendation & Approval Flow
```mermaid
sequenceDiagram
  actor Admin
  participant BE as Express API
  participant DB as MongoDB
  participant GM as Google Gemini
  participant SM as SMTP Server

  Admin->>BE: POST /api/admin/retention/generate/:userId
  BE->>DB: Load minimal context (no password/email/tokens)
  BE->>GM: Generate structured JSON (20s timeout)
  GM-->>BE: JSON draft (validated + max 1 repair retry)
  BE->>DB: Save RetentionRecommendation (status: pending)
  Admin->>BE: PATCH /api/admin/retention/:id (edit + status: approved)
  BE->>DB: Save approval + admin Notification
  Admin->>BE: POST /api/admin/retention/:id/send-email
  BE->>SM: Send HTML-escaped email (only if approved & unsent)
  BE->>DB: Save EmailLog (idempotencyKey)
```

