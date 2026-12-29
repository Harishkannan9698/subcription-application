# Screenshot Capture Checklist

Browser automation / screenshot capture tools (`chrome_devtools` MCP) are not available in this environment, so **no fake or generated screenshots are included**. Capture genuine screenshots manually from your running application using clean **test/demo data only** (no real customer PII) at a consistent viewport (e.g., `1440×900` desktop) and save them in this folder (`docs/screenshots/`).

## Public
- [ ] `01-landing-page.png` — `/` (hero, features, pricing preview, footer)
- [ ] `02-pricing-page.png` — `/pricing` (monthly/yearly toggle, Starter/Professional/Enterprise cards)
- [ ] `03-login-page.png` — `/login` (dark auth card, validation state optional)
- [ ] `04-register-page.png` — `/register` (customer signup form)

## Customer Portal (Authenticated `customer`)
- [ ] `05-customer-dashboard.png` — `/customer` (overview cards, activity summary, recent invoices)
- [ ] `06-customer-subscription.png` — `/customer/subscription` (active/trialing plan, cancel/change controls)
- [ ] `07-customer-billing.png` — `/customer/billing` (invoice table, filters, invoice details modal)
- [ ] `08-customer-activity.png` — `/customer` activity history section (or expanded activity list)

## Admin Portal (Authenticated `admin`)
- [ ] `09-admin-dashboard.png` — `/admin` (top KPI cards: MRR, ARR, Customers, Active Subs, Trials, Churn Rate)
- [ ] `10-admin-customers.png` — `/admin/customers` (live customer table + detail modal)
- [ ] `11-admin-subscriptions.png` — `/admin/subscriptions` (live subscription table + filters)
- [ ] `12-admin-invoices.png` — `/admin/invoices` (all-customer invoice table + detail modal)
- [ ] `13-admin-churn.png` — `/admin/churn` (LOW/MEDIUM/HIGH breakdown, scoring factors, data quality)
- [ ] `14-admin-retention.png` — `/admin/retention` (Gemini-drafted recommendation, edit/approve/send controls)
- [ ] `15-admin-emails.png` — `/admin/emails` (SMTP status, audit logs, delivery badges)
- [ ] `16-admin-analytics.png` — `/admin` charts section (revenue trend, growth, plan & churn charts)
- [ ] `17-admin-reports.png` — `/admin/reports` (5 report cards, filter panel, preview table, Export CSV button)

After capturing, update the **Application Screenshots** section in [README.md](../../README.md) with standard relative Markdown image links (`![Landing Page](docs/screenshots/01-landing-page.png)`).

