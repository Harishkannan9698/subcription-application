# SubscribeBox — 15 Hands-On Developer Practice Tasks

These exercises are intentionally **not implemented for you** — use them to practice navigating and extending the real codebase safely.

---

1. **Change the landing page heading** — Inspect `frontend/src/pages/public/LandingPage.jsx`; update hero text; verify via `npm run dev` (learns JSX editing & HMR).
2. **Add a new dashboard statistic** — Inspect `backend/controllers/activityController.js` (`computeUserSummary`) & `CustomerOverviewPage.jsx`; return `last7DaysLogins` and display a `StatCard`; test with `npm run build` (learns full-stack data flow).
3. **Modify a form validation message** — Inspect `frontend/src/pages/auth/RegisterPage.jsx` & `backend/validators/authValidators.js`; update password min-length message consistently; verify in UI (learns synced validation).
4. **Add a new API response field** — Inspect `backend/routes/healthRoutes.js`; add `nodeVersion` (non-sensitive) to `GET /api/health`; test via `curl http://localhost:5000/api/health` (learns Express response shaping).
5. **Add a customer activity event** — Inspect `backend/utils/activityConstants.js` & `frontend/src/hooks/useActivityTracking.js`; add `viewed_pricing` to `ACTIVITY_ACTIONS`; verify `POST /api/activity/track` accepts it (learns standardized event design).
6. **Modify a churn scoring test** — Inspect `backend/tests/churn.test.js`; add a test for `recentUsageCount = 5, previousUsageCount = 10` (exact 50% boundary); run `npm --prefix backend test` (learns boundary testing).
7. **Add an invoice filter** — Inspect `backend/controllers/invoiceController.js` & `CustomerBillingPage.jsx`; support filtering by `billingReason`; test via query param (learns query construction).
8. **Add a new admin table column** — Inspect `frontend/src/pages/admin/AdminCustomersPage.jsx`; add a `Trial Status` column to `columns`; verify in `npm run lint` & `build` (learns `DataTable` config).
9. **Improve an empty state** — Inspect `frontend/src/components/ui/EmptyState.jsx` & `AdminInvoicesPage.jsx`; add a helpful CTA button; verify in browser (learns UX polish).
10. **Add a new notification preference** — Inspect `backend/models/User.js`, `emailController.js`, & `CustomerSettingsPage.jsx`; add `trialReminderEnabled` boolean (learns schema → controller → UI updates).
11. **Debug a failing API request** — Temporarily pass `riskLevel=INVALID` to `GET /api/admin/churn?riskLevel=INVALID`; inspect `400 INVALID_RISK_LEVEL` and `X-Request-Id` header in DevTools (learns HTTP debugging).
12. **Add a new protected route** — Inspect `frontend/src/App.jsx` & `CustomerLayout.jsx`; add a placeholder `/customer/help` route wrapped in `ProtectedRoute` + `RoleBasedRoute` (learns React Router & guards).
13. **Add a justified database index** — Inspect `backend/models/Notification.js`; analyze which field admin/customer queries filter most and add an appropriate index (learns Mongoose indexing).
14. **Improve API error handling** — Inspect `backend/middleware/errorMiddleware.js`; add a test in `backend/tests/securityAndApi.test.js` verifying `PayloadTooLarge` returns `413 PAYLOAD_TOO_LARGE` (learns error mapping & regression testing).
15. **Add an automated test** — Create a test inside `backend/tests/step16.test.js` verifying `escapeRegex()` on `$^[]` characters; run `npm --prefix backend test` (learns `node:test` & security testing).

