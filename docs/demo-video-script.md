# SubscribeBox — 2-Minute Demo Video Script

**Target Duration:** ~2:00 (120 seconds)  
**Pre-recording setup (required):** Run the deployed or local app connected to MongoDB Atlas, Stripe Test Mode (with test card `4242 4242 4242 4242`), Gemini API key, and a test SMTP inbox (e.g., Mailtrap or test Gmail). Populate with fictional test customers only — **never show real personal data, `.env` files, or API keys**.

---

## Segment Breakdown

| Time | Segment | Screen to Display | Action to Perform | Important Visual Element |
| --- | --- | --- | --- | --- |
| **0:00–0:15** | Introduction | Landing page hero (`/`) | Slow hold on hero headline and dashboard preview | SubscribeBox logo, *"Subscriptions made simple. Growth made smarter."* |
| **0:15–0:35** | Landing & Pricing | `/` → `/pricing` | Scroll briefly through features; click **Explore Plans**; toggle Monthly / Yearly | Highlighted **Professional** plan, yearly savings, 7-day trial label |
| **0:35–0:55** | Customer Auth | `/register` → `/login` → `/customer` | Register a test customer (or log in to pre-seeded demo account); show redirect to `/customer` | Clean dark auth card, role-based redirect, protected route session |
| **0:55–1:15** | Trial & Stripe Checkout | `/pricing` → Stripe Test Checkout → `/customer/subscription` | Click **Select Plan** on Professional, enter Stripe test card `4242…`, complete checkout, return to subscription view | **TEST MODE** badge on Stripe Checkout, webhook-synced status & trial end date |
| **1:15–1:35** | Admin Portal | `/admin` → `/admin/customers` → `/admin/invoices` | Sign in as admin; show KPI cards; quickly open Customers and Invoices tables | Live MRR/ARR/Customers cards, real synced invoice row |
| **1:35–1:50** | Churn & Gemini AI Retention | `/admin/churn` → `/admin/retention` | Show rule-based risk score breakdown (`LOW`/`MEDIUM`/`HIGH`); open a `pending` Gemini recommendation draft and highlight the Approve / Send Email controls | Transparent rule points (`+30`/`+25`/`+40`), human-in-the-loop approval notice |
| **1:50–2:00** | Analytics, Reports & Close | `/admin` charts / `/admin/reports` | Flash revenue & churn charts, click **Export CSV** on one report, fade out | Clean dark analytics charts & CSV download toast |

---

## Narration Script (Read Aloud — ~290 words / ~2 min at calm pace)

- **0:00–0:15:**  
  *"Hi, I'm presenting SubscribeBox — an AI-powered SaaS subscription management platform built with React, Node.js, Express, MongoDB, Stripe, and Google Gemini. It helps businesses manage recurring plans, track engagement, and retain at-risk customers."*
- **0:15–0:35:**  
  *"Customers start on the marketing homepage and explore three plans — Starter, Professional, and Enterprise — with monthly or yearly billing and a seven-day free trial. Pricing is enforced on the backend so frontend values can never be tampered with."*
- **0:35–0:55:**  
  *"New users register securely with bcrypt-hashed passwords and JWT authentication. Public signups always receive the customer role, and protected routes enforce strict role separation between customer and admin portals."*
- **0:55–1:15:**  
  *"Choosing a plan opens Stripe Checkout in test mode with a seven-day trial. After checkout, SubscribeBox never trusts the redirect URL alone — signed Stripe webhooks verify and sync subscriptions and invoices idempotently into MongoDB."*
- **1:15–1:35:**  
  *"On the admin console, teams monitor real-time MRR, ARR, churn rate, customers, and synchronized invoices. Every metric is aggregated on the backend directly from MongoDB records."*
- **1:35–1:50:**  
  *"A deterministic rule-based engine scores churn risk from login recency, falling usage, and unresolved payment failures up to 95 points. Admins then use Google Gemini to draft personalized retention strategies — always reviewed and approved by a human before any email is sent."*
- **1:50–2:00:**  
  *"Finally, admins can filter analytics by date range and stream formula-safe CSV reports across customers, subscriptions, revenue, churn, and activity. Thank you for watching SubscribeBox."*

