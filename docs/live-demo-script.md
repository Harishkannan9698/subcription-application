# SubscribeBox — Two-Minute Live Demo Script

**Target Duration:** ~2:00 (120 seconds)  
**Pre-demo check:** Ensure backend is warm (`GET /api/health/ready` → `200`), use **Stripe Test Mode** and **fictional test data only** — never show `.env` files, API keys, or real customer info.

---

| Time | Segment | What to Click | What to Explain | Expected Screen | Backup if Service Fails |
| --- | --- | --- | --- | --- | --- |
| **0:00–0:15** | Introduction | Open `/` | *"SubscribeBox is an AI-powered SaaS subscription management platform unifying Stripe billing, explainable churn scoring, and human-approved Gemini retention drafts."* | Hero headline, dark SaaS theme, dashboard preview | Keep static slide deck ready if browser loses internet |
| **0:15–0:35** | Auth & Pricing | Click **Explore Plans** (`/pricing`) → toggle Monthly/Yearly → click **Register** (`/register`) or **Login** (`/login`) | *"Three authoritative plans live on the backend with a 7-day trial. Public signup always enforces the customer role with bcrypt hashing and JWT auth."* | Highlighted Professional plan (`$19/mo` or `$190/yr`), dark auth card, redirect to `/customer` | Log in with pre-seeded test customer instead of registering live |
| **0:35–0:55** | Subscription & Stripe Test Checkout | On `/pricing`, click **Select Plan** → Stripe Checkout → enter `4242 4242 4242 4242` | *"Backend resolves the Stripe Price ID and opens Test Mode Checkout with a 7-day trial. We never trust the redirect URL alone — signed webhooks sync state."* | Stripe **TEST MODE** checkout → `/customer/subscription/success` | Show `/customer/subscription` for a pre-synced test trial account and explain webhook flow |
| **0:55–1:15** | Customer Dashboard & Invoices | Open `/customer` → `/customer/billing` → open an invoice modal | *"Customers see a real trial countdown, live activity history, in-app Notification Center, and ownership-verified Stripe invoice PDFs."* | KPI cards, trial countdown banner, invoice table & modal | Show previously synced invoice modal; explain PDF availability |
| **1:15–1:35** | Admin Dashboard & Churn Monitoring | Sign in as admin → `/admin` → `/admin/churn` | *"Admins monitor live MRR, ARR, churn rate, and global search. Our deterministic rule-based engine scores churn 0–95 — never using AI for scores."* | KPI cards, charts, `LOW`/`MEDIUM`/`HIGH` risk rows & `dataQuality` flags | Show pre-run assessment snapshot if DB is empty; run Scenarios A–F slide |
| **1:35–1:50** | Gemini AI Retention | Open `/admin/retention` → open draft (or click Generate) | *"Gemini drafts personalized strategies from a minimal, secret-free context. Drafts stay pending until an admin reviews and approves before emailing."* | Pending/approved draft with strategy, offer, subject, message & Approve button | Open an already-saved draft if Gemini hits `429` rate limit |
| **1:50–2:00** | Outcome & Close | Flash `/admin/reports` (or `/admin` overview) | *"Every metric comes from real MongoDB data, CSV exports prevent formula injection, and 34 automated backend tests pass. Thank you!"* | Reports cards & clean Export CSV button | Return to Title/Conclusion slide |

