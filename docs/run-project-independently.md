# SubscribeBox — Run the Project Independently

Every command below matches the actual scripts in root `package.json`, `backend/package.json`, and `frontend/package.json`.

---

## 1. Required Software
- **Node.js** `v20+` (`v24.17.0` tested) & **npm** `v10+`
- **Git**
- **MongoDB Atlas** account (free M0 cluster works for local dev)
- **Optional for full billing/AI/email testing:** Stripe Test Mode account (+ Stripe CLI), Google AI Studio API key, SMTP sandbox (Mailtrap / Ethereal / Gmail App Password)

## 2. Install Dependencies
```bash
git clone https://github.com/Harishkannan9698/subcription-plan-application.git
cd subcription-plan-application
npm install
npm run install:all
```

## 3. Configure Environment Files
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Fill in `backend/.env` (at minimum `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL=http://localhost:5173`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) and `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api`).

*(Optional)* Add Stripe Test Mode keys (`sk_test_...`, `pk_test_...`, 6 `price_...` IDs, `whsec_...`), rotated `GEMINI_API_KEY`, and SMTP App Password settings.

## 4. Bootstrap Admin Account (One-Time)
```bash
npm --prefix backend run seed:admin
```

## 5. Run Development Servers
```bash
# Both backend (5000) and frontend (5173) together via concurrently
npm run dev

# Or individually in separate terminals
npm run server
npm run client
```

## 6. Local Stripe Webhook Forwarding (Optional)
```bash
stripe login
stripe listen --forward-to http://localhost:5000/api/stripe/webhook
```
Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` in `backend/.env` and restart the backend.

## 7. Build, Lint & Test Commands
```bash
# Backend automated test suite (34 tests across 9 suites)
npm --prefix backend test

# Frontend lint & production build
npm run lint
npm run build

# Preview built frontend locally
npm --prefix frontend run preview

# Production dependency security audits
npm --prefix backend audit --omit=dev
npm --prefix frontend audit --omit=dev
```

