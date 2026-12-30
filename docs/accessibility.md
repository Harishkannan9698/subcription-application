# SubscribeBox — Accessibility Notes (WCAG 2.2 AA Practical Review)

This document records accessibility practices implemented in SubscribeBox and areas requiring manual assistive-technology testing.

## Implemented Improvements
- **Skip Navigation Link:** Added `.skip-link` (*"Skip to main content"*) pointing to `<main id="main-content" tabIndex={-1}>` in both [CustomerLayout.jsx](../frontend/src/layouts/CustomerLayout.jsx) and [AdminLayout.jsx](../frontend/src/layouts/AdminLayout.jsx).
- **Focus Visibility:** Global `:focus-visible` rule (`2px solid var(--color-primary)`, `outline-offset: 2px`) in [global.css](../frontend/src/styles/global.css).
- **Keyboard & Modal Handling:** [Modal.jsx](../frontend/src/components/ui/Modal.jsx) sets `role="dialog"`, `aria-modal="true"`, `aria-labelledby="modal-title"`, locks background scroll, closes on `Escape`, and closes on backdrop click.
- **Accessible Names & Labels:**
  - Icon-only buttons carry explicit `aria-label` values (e.g., menu toggle, notifications with dynamic unread count, close modal, password visibility toggle, pagination arrows).
  - Form inputs pair `<label htmlFor>` with matching `id` attributes and inline error messaging.
- **Status & Error Announcements:**
  - Alert banners use `role="alert"` for errors/payment failures and `role="status"` for trial countdown and scheduled cancellation notices.
  - Dynamic search loading states use `aria-live="polite"`.
- **Pagination Semantics:** Active page buttons include `aria-current="page"`.
- **Color Contrast:** Primary text (`#F8FAFC`) on deep navy background (`#080B16`) and card (`#151C30`) provides strong readability; muted text uses `#94A3B8`.

## Not Yet Manually Verified
- Full screen-reader walkthrough (NVDA / VoiceOver / JAWS).
- Automated Lighthouse / axe-core contrast & ARIA audit against a live rendered build (no browser tool available in this workspace).
- Keyboard focus trapping inside `Modal.jsx` (currently closes on `Escape`, full tab-ring trap can be added as a future enhancement).

