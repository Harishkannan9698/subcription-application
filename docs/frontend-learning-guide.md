# SubscribeBox — Frontend Code Understanding Guide

Practical walkthrough of the actual React 19 + Vite 6 frontend code.

---

## 1. Entry Point: `frontend/src/main.jsx`
```jsx
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```
- **`React.StrictMode`** intentionally mounts components and runs `useEffect` twice in development to catch bugs — that is why [useActivityTracking.js](../frontend/src/hooks/useActivityTracking.js) passes a unique `eventId` to prevent duplicate activity rows!

## 2. Routing & Code Splitting: `frontend/src/App.jsx`
- Wraps the app in `ToastProvider` → `AuthProvider` → `BrowserRouter` → `Suspense`.
- **Public & Auth pages** (`LandingPage`, `PricingPage`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `NotFoundPage`) are imported eagerly for fast first paint.
- **Customer (7) & Admin (9) portal pages** use `React.lazy(() => import(...))`, splitting them into small separate JS chunks downloaded only when visited. This reduced the initial entry chunk from `389.13 kB` to **`278.27 kB`**.

## 3. Authentication Context: `frontend/src/context/AuthContext.jsx`
Holds:
- `user` (safe object from backend — never includes `password`)
- `token` (JWT from `localStorage` under `subscribebox_token`)
- `isAuthenticated` (`Boolean(user && token)`)
- `isLoading` (`true` during initial `GET /api/auth/me` session verification)

**On page reload:**
1. Reads stored token from `localStorage`.
2. Calls `GET /api/auth/me` to verify the token with MongoDB.
3. If valid → restores `user`. If `401`/expired → clears token and sets `user = null`.
4. Sets `isLoading = false` so `ProtectedRoute` never flashes private UI prematurely.

## 4. Protected & Role-Based Routes
- [ProtectedRoute.jsx](../frontend/src/components/common/ProtectedRoute.jsx): Waits while `isLoading` is `true`, otherwise redirects unauthenticated visitors to `/login`.
- [RoleBasedRoute.jsx](../frontend/src/components/common/RoleBasedRoute.jsx): Checks `allowedRoles.includes(user.role)` and redirects customers to `/customer` or admins to `/admin`.
- *Remember:* React route guards are **UX only**. Real security runs on Express middleware (`authenticate` + `authorizeRoles`).

## 5. Shared Axios Client: `frontend/src/services/api.js`
```js
const API_BASE_URL =
  configuredBaseUrl || (import.meta.env.DEV ? 'http://localhost:5000/api' : '');
```
- **Dev vs Production:** `http://localhost:5000/api` is used **only** when `import.meta.env.DEV` is true; production Vercel builds require `VITE_API_BASE_URL`.
- **Request interceptor:** Automatically adds `Authorization: Bearer <token>` if stored.
- **Response interceptor:** On HTTP `401` (excluding `/auth/login` and `/auth/register`), clears `localStorage` and invokes `AuthContext`'s `clearAuthState()`.
- **`checkApiHealth()`:** Returns `'online'` (`200`), `'degraded'` (`503` when DB disconnected), or `'offline'`.

## 6. Feature API Services (`frontend/src/services/`)
Each domain has its own thin wrapper reusing `apiClient`:
- `authService.js`, `subscriptionService.js`, `invoiceService.js`, `activityService.js`, `churnService.js`, `retentionService.js`, `emailService.js`, `analyticsService.js`, `reportService.js` (handles `responseType: 'blob'` CSV downloads & parses JSON error blobs!), `notificationService.js`, `searchService.js`.

## 7. Key Reusable Components & Hooks
- **Layout shells:** `CustomerLayout.jsx` & `AdminLayout.jsx` (include WCAG skip-to-content link `<a href="#main-content">`).
- **UI primitives (`src/components/ui/`):** `Button`, `Card`, `Badge`, `Input`, `Modal` (`Escape` close, `role="dialog"`), `ConfirmDialog`, `Dropdown`, `EmptyState`, `LoadingSpinner`, `ToastNotification`.
- **Tables (`src/components/tables/`):** `DataTable` (requires unique `rowKey`), `SearchBar`, `Pagination` (windowed to ~7 page buttons with `…`).
- **Custom hooks:**
  - `useAuth()` — reads `AuthContext`.
  - `useToast()` — triggers toast alerts.
  - `useDebounce(value, 300)` — prevents API calls on every keystroke in `GlobalSearchModal`.
  - `useActivityTracking(action)` — records deduplicated visits safely.
  - `useAnalytics(filter)` & `useReports()` — encapsulate loading/error/filter state.

## 8. Form Validation & Error Handling
- Auth forms (`LoginPage.jsx`, `RegisterPage.jsx`) validate client-side (email regex, 8+ char password, confirm match) **and** map backend `express-validator` field errors back into inline `<Input error={...} />` messages.
- Async pages display `role="alert"` error cards with **Retry** buttons instead of silently failing.

