# SubscribeBox — Performance Optimizations

Only justified, maintainable optimizations were added — avoiding premature caching or extra architectural complexity.

## Frontend Optimizations
1. **Route-Level Code Splitting (`React.lazy` + `Suspense`):** All 7 Customer portal pages and all 9 Admin console pages in [App.jsx](../frontend/src/App.jsx) load lazily on demand, reducing the initial JavaScript downloaded by public visitors on `/` and `/pricing`.
2. **Manual Vendor Chunk Splitting:** [vite.config.js](../frontend/vite.config.js) splits `icons` (`lucide-react`), `vendor` (`react`, `react-dom`, `react-router-dom`), and `http` (`axios`) into cacheable chunks.
3. **Debounced Global Search:** [GlobalSearchModal.jsx](../frontend/src/components/navigation/GlobalSearchModal.jsx) uses [useDebounce.js](../frontend/src/hooks/useDebounce.js) (`300ms`) so typing does not fire an API call on every keystroke.
4. **Windowed Pagination:** [Pagination.jsx](../frontend/src/components/tables/Pagination.jsx) limits rendered page buttons (`1 … current-1 current current+1 … totalPages`) for large tables.
5. **Notification Center Pagination:** Loads 6 notifications per page with **Load more** instead of fetching entire histories.

## Backend Optimizations
1. **Targeted Projections:** Controllers explicitly `.select(...)` required fields (excluding passwords, HTML bodies in list views, and activity metadata in CSV activity reports).
2. **Parallel Queries:** Dashboards, analytics, global search, and churn scoring use `Promise.all()` to run independent MongoDB reads concurrently.
3. **Batched Churn Processing:** `calculateAllCustomerChurnRisks()` processes customers in batches of 10 with an overlap lock.
4. **Streaming CSV Exports:** [csvGenerator.js](../backend/utils/csvGenerator.js) streams MongoDB cursors (`batchSize: 200`, `MAX_EXPORT_ROWS = 5000`) with backpressure handling (`drain`) instead of buffering entire files in RAM.
5. **Compound & Partial Indexes:** Defined on `Invoice`, `Activity`, `ChurnRisk`, `RetentionRecommendation`, `EmailLog`, and `Notification` collections to keep filtering, unread counts, and aggregations fast.

## Not Yet Benchmarked
- Live MongoDB Atlas query timings (`explain()` plans) and real-world Core Web Vitals (LCP/INP/CLS) have not been measured because no live database or browser runner is connected in this environment.

