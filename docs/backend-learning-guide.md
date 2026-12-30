# SubscribeBox — Backend Code Understanding Guide

How the Node.js + Express 4 backend processes every HTTP request from start to finish.

---

## 1. Startup Sequence: `backend/server.js`
1. `validateEnv()` checks `MONGODB_URI`/`MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL`, `PORT`, and rejects `sk_live_*`. In `NODE_ENV=production`, invalid config exits immediately with code **`1`**.
2. `connectDatabase()` connects Mongoose with timeouts (`serverSelectionTimeoutMS: 5000`, `connectTimeoutMS: 10000`, `socketTimeoutMS: 20000`, `maxPoolSize: 10`). In production, failed DB connection exits with code **`1`**.
3. `app.listen(env.port)` opens the server.
4. If DB is connected and `ENABLE_CHURN_CRON !== 'false'`, starts `startChurnScoringJob()`.
5. Registers `SIGINT`/`SIGTERM` handlers to stop cron, close HTTP server, and disconnect Mongoose gracefully.

## 2. Express Middleware Pipeline Order: `backend/app.js`
Order **matters** in Express:
1. `app.set('trust proxy', 1)` — accurate client IP behind Render proxy.
2. `app.disable('x-powered-by')` — hides Express version.
3. `requestIdMiddleware` — attaches/echoes `X-Request-Id`.
4. `helmet()` — security headers (`nosniff`, HSTS, etc.).
5. `cors(...)` — allows only origins in `env.frontendOrigins` (`403 CORS_ORIGIN_DENIED` otherwise).
6. `morgan(...)` — concise logs in dev, `combined` in prod.
7. **Stripe Webhooks (`['/api/webhooks/stripe', '/api/stripe/webhook']`)** mounted with **`express.raw({ type: 'application/json' })` BEFORE `express.json()`** so signature verification gets raw unmodified bytes!
8. `express.json({ limit: '100kb' })` & `express.urlencoded({ extended: true, limit: '100kb' })`.
9. `apiRateLimiter` (`300 req / 15 min`, skips `/health`, `/health/live`, `/health/ready`).
10. Feature routers (`/api/health`, `/api/auth`, `/api/subscriptions`, `/api/invoices`, `/api/notifications`, `/api/activity`, `/api/admin/*`).
11. `notFoundMiddleware` (`404`) → `errorMiddleware` (maps errors, logs `5xx` with `logger.error`, hides prod stacks).

## 3. Concrete Request Lifecycle Example
**Example:** Admin runs `GET /api/admin/churn?riskLevel=HIGH`
1. **Frontend:** `churnService.js` calls `apiClient.get('/admin/churn', { params: { riskLevel: 'HIGH' } })` with `Authorization: Bearer <jwt>`.
2. **Route ([churnRoutes.js](../backend/routes/churnRoutes.js)):** Runs router-level `authenticate` and `authorizeRoles('admin')`, then dispatches to `getChurnList`.
3. **Middleware (`authMiddleware.js` + `roleMiddleware.js`):**
   - Verifies JWT via `JWT_SECRET`.
   - Reloads live `User` from MongoDB (`isActive === true`).
   - Verifies `req.user.role === 'admin'` (else `403 FORBIDDEN`).
4. **Controller ([churnController.js](../backend/controllers/churnController.js)):** Parses pagination (`limit <= 50`), validates `riskLevel` against `['LOW', 'MEDIUM', 'HIGH']`, safely escapes any regex search.
5. **Database (`ChurnRisk` model):** Queries `{ isLatest: true, riskLevel: 'HIGH' }`, populates `user` (`name email` only), sorts by `riskScore` desc.
6. **Response:** Returns `{ success: true, message: '...', data: { assessments, pagination } }`.
7. **On error:** Calls `next(error)` → `errorMiddleware` logs redacted structured JSON (`requestId`, `code`, `statusCode`, `path`) and sends safe JSON back to the frontend.

## 4. Layer Responsibilities
- **Routes (`backend/routes/`):** Map HTTP method + path → middleware → controller. No business math here.
- **Validators (`backend/validators/`):** `express-validator` rules returning clean `400 VALIDATION_ERROR`.
- **Controllers (`backend/controllers/`):** Parse/validate HTTP input, enforce ownership/authorization, call services/models, format HTTP response.
- **Services (`backend/services/`):** Reusable business logic (`stripeSyncService`, `churnScoringService`, `geminiRetentionService`, `emailService`, `analyticsService`, `reportService`, `activityService`, `notificationService`, `customerContextService`).
- **Models (`backend/models/`):** Mongoose schemas, validation, hooks, indexes, and `toSafeObject()`.

