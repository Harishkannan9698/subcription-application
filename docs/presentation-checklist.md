# SubscribeBox — Demonstration Data Plan & Presentation Checklist

## 1. Safe Demonstration-Data Plan (Isolated Test / Staging Environment ONLY)

> **Rules:** Never use real customer personal information, never write passwords into documentation, and never seed fake records into production. Clearly label test/staging records as demo accounts.

| Account | Role | Suggested Email (Example) | Subscription / Scenario | Expected Churn Risk |
| --- | --- | --- | --- | --- |
| Admin Demo | `admin` | `admin-demo@example.com` *(via `seed:admin` env vars)* | Admin Console access | N/A |
| Customer 1 | `customer` | `demo-active@example.com` | **Active** Professional (`month`), recent login, steady usage, paid test invoice | **LOW (`0`)** |
| Customer 2 | `customer` | `demo-trial@example.com` | **Trialing** Starter (`month`, 7-day trial), no login for 9 days | **MEDIUM (`30`)** |
| Customer 3 | `customer` | `demo-highrisk@example.com` | **Past Due** Enterprise (`month`), no login 14d, usage drop, unresolved failed test invoice | **HIGH (`95`)** |

**How to populate safely:**
1. Create the admin account via `npm --prefix backend run seed:admin` using env vars in your local/staging `backend/.env`.
2. Register the 3 fictional customer accounts through `/register` (keeping passwords solely in your password manager).
3. Use Stripe **Test Mode** cards (`4242 4242 4242 4242` success; `4000 0000 0000 0002` decline) to generate real test subscriptions & test invoices via verified webhooks.
4. Run `POST /api/admin/churn/run-assessment` to compute real `ChurnRisk` snapshots.

---

## 2. Final Presentation Checklist

Mark each item `[x]` **only** after verifying it directly before your evaluation:

- [ ] Application starts successfully (`npm run dev` or live Vercel + Render URLs)
- [ ] Backend health check passes (`GET /api/health/ready` returns `200`)
- [ ] MongoDB Atlas database connection verified
- [ ] Customer login works and persists across browser refresh
- [ ] Admin login works and enforces RBAC
- [ ] Stripe Test Mode checkout verified (`4242...`)
- [ ] Invoice page (`/customer/billing` & `/admin/invoices`) works
- [ ] Churn assessment runs and displays scores + `dataQuality`
- [ ] Gemini retention recommendation generates & requires approval
- [ ] Test SMTP email delivers to sandbox/test inbox & logs in `/admin/emails`
- [ ] Screenshots captured from the actual running app (`docs/screenshots/`)
- [ ] 2-minute demo video recorded ([live-demo-script.md](live-demo-script.md))
- [x] GitHub repository accessible (`https://github.com/Harishkannan9698/subcription-plan-application.git`) — *push Steps 15–20 commits before presentation*
- [x] README updated ([README.md](../README.md))
- [x] Presentation content reviewed ([presentation-content.md](presentation-content.md))
- [x] Viva questions prepared ([final-viva-questions.md](final-viva-questions.md))

