# AI Tools & AI Functionality Documentation

This document clearly separates **(1) AI-assisted software development** from **(2) AI functionality inside SubscribeBox itself**.

---

## 1. AI-Assisted Development Tools
- **Tool Used:** Antigravity (Google DeepMind agentic coding assistant)
- **How it was used during development:**
  - Auditing workspace structure and existing code across Steps 1–14.
  - Drafting boilerplate React components, Express controllers/services, Mongoose schemas, and `node:test` test suites.
  - Fixing identified bugs (webhook retry reclamation, analytics date alignment, live wiring for Admin Customers/Subscriptions, windowed pagination, production hardening).
  - Preparing structured technical documentation, Mermaid diagrams, and presentation materials.
- **Human Verification Responsibility:** All code, security controls, Stripe test configurations, deployment secrets, and live E2E tests remain the responsibility of the developer/student to review, understand, and verify before submission or production use.

---

## 2. In-Application AI Functionality (Google Gemini API)
- **SDK & Model:** Official `@google/genai` SDK, backend-only, default model `gemini-2.5-flash` (`GEMINI_MODEL` env var).
- **Where it runs:** Exclusively on the Node.js backend in [geminiRetentionService.js](../backend/services/geminiRetentionService.js). `GEMINI_API_KEY` is never exposed to the frontend.

### What AI Generates
Given a customer's latest churn assessment and subscription context, Gemini drafts **structured JSON** for administrator review:
1. `recommendationType` (`engagement`, `payment_recovery`, `usage_reactivation`, `loyalty`, or `subscription_retention`)
2. `suggestedStrategy` — concise retention approach
3. `reason` — explanation grounded only in the supplied context
4. `suggestedOffer` — optional reviewable suggestion (unknown offer types automatically fall back to `none`)
5. `subject` — short personalized email subject (≤ 140 chars)
6. `generatedMessage` — friendly 2-paragraph draft body (≤ 2,000 chars, instructed never to mention churn scores)
7. `adminNextAction` — recommended next step for the admin

### What Is Calculated by Deterministic Backend Rules (NOT AI)
| Responsibility | Handled By |
| --- | --- |
| Churn risk score (`0–95`) & `LOW`/`MEDIUM`/`HIGH` label | **Deterministic rules** in [churnScoringService.js](../backend/services/churnScoringService.js) |
| Login recency (`+30`), falling usage (`+25`), failed payment (`+40`) | **Deterministic rules** |
| Missing/insufficient data flags | **Deterministic rules** |
| MRR, ARR, churn rate, revenue growth, CSV reports | **MongoDB aggregations & pure JS helpers** |
| Subscription status, billing dates, invoice status | **Verified Stripe webhooks** |

Gemini **cannot** calculate or modify churn scores, apply discounts, change subscriptions, or send emails automatically.

---

## 3. Human Review & Output Safety
- Every Gemini output is treated as **untrusted input**:
  - Markdown code fences are stripped before `JSON.parse()`.
  - Strict enum, required-field, and max-length validation runs before database storage.
  - At most **one repair call** is attempted if malformed JSON is returned; otherwise the API returns `502 AI_INVALID_OUTPUT`.
  - Requests time out after `20s` (`504 AI_TIMEOUT`); rate limits return `429 AI_RATE_LIMITED`; API keys are redacted from error messages.
- Drafts are saved with `status: "pending"`.
- Only drafts explicitly marked `approved` by an admin can be sent via `POST /api/admin/retention/:recommendationId/send-email`, and HTML content is strictly escaped in [retentionTemplate.js](../backend/templates/emails/retentionTemplate.js).

---

## 4. Data Privacy Considerations
[customerContextService.js](../backend/services/customerContextService.js) sends **only minimal, non-sensitive context** to Gemini:
- **Included:** Customer first/full name, plan ID, subscription status, billing interval, cancellation flag, churn score/level, triggered rule codes, last login date (YYYY-MM-DD), recent/previous usage counts, data quality flags, payment failure boolean/count, latest invoice status.
- **Excluded:** Passwords, password hashes, email addresses, JWT tokens, Stripe IDs, API keys, card details, and billing addresses.

---

## 5. Known AI Limitations
- LLM output is non-deterministic and may occasionally sound generic or fail JSON formatting even with `responseMimeType: "application/json"`.
- Gemini cannot verify real-world billing facts outside the provided context; human admins must review every draft before approval.
- Free-tier Gemini API quotas can trigger `429` rate limits under rapid manual testing.

