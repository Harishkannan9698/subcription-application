// Demo data only — illustrative subscription records and chart metrics.

export const MOCK_CUSTOMER_SUBSCRIPTION = {
  id: 'sub_demo_001',
  plan: 'Professional',
  price: 49,
  interval: 'Monthly',
  status: 'Trialing',
  trialRemainingDays: 5,
  trialEndsDate: '2027-01-03',
  startDate: '2026-12-27',
  nextBillingDate: '2027-01-03',
  paymentMethod: 'Demo Card ·••• 4242 (No real card stored)',
};

export const MOCK_SUBSCRIPTIONS = [
  {
    id: 'sub_201',
    customer: 'Aarav Patel',
    plan: 'Professional',
    amount: 49,
    interval: 'Monthly',
    status: 'Active',
    startDate: '2026-08-14',
    nextBillingDate: '2027-01-14',
  },
  {
    id: 'sub_202',
    customer: 'Maya Lin',
    plan: 'Enterprise',
    amount: 129,
    interval: 'Monthly',
    status: 'Active',
    startDate: '2026-06-03',
    nextBillingDate: '2027-01-03',
  },
  {
    id: 'sub_203',
    customer: 'Daniel Brooks',
    plan: 'Starter',
    amount: 19,
    interval: 'Monthly',
    status: 'Trialing',
    startDate: '2026-12-24',
    nextBillingDate: '2026-12-31',
  },
  {
    id: 'sub_204',
    customer: 'Sofia Alvarez',
    plan: 'Professional',
    amount: 49,
    interval: 'Monthly',
    status: 'Past Due',
    startDate: '2026-05-22',
    nextBillingDate: '2026-12-22',
  },
  {
    id: 'sub_205',
    customer: 'Noah Bennett',
    plan: 'Enterprise',
    amount: 1236,
    interval: 'Yearly',
    status: 'Active',
    startDate: '2026-04-11',
    nextBillingDate: '2027-04-11',
  },
  {
    id: 'sub_206',
    customer: 'Priya Nair',
    plan: 'Starter',
    amount: 19,
    interval: 'Monthly',
    status: 'Canceled',
    startDate: '2026-03-19',
    nextBillingDate: '—',
  },
  {
    id: 'sub_207',
    customer: 'Ethan Foster',
    plan: 'Professional',
    amount: 468,
    interval: 'Yearly',
    status: 'Active',
    startDate: '2026-09-08',
    nextBillingDate: '2027-09-08',
  },
  {
    id: 'sub_208',
    customer: 'Chloe Martin',
    plan: 'Starter',
    amount: 19,
    interval: 'Monthly',
    status: 'Trialing',
    startDate: '2026-12-26',
    nextBillingDate: '2027-01-02',
  },
  {
    id: 'sub_209',
    customer: 'Hana Takahashi',
    plan: 'Enterprise',
    amount: 129,
    interval: 'Monthly',
    status: 'Past Due',
    startDate: '2026-02-15',
    nextBillingDate: '2026-12-15',
  },
];

export const MOCK_REVENUE_SERIES = [
  { month: 'Jul', mrr: 6200 },
  { month: 'Aug', mrr: 7150 },
  { month: 'Sep', mrr: 7900 },
  { month: 'Oct', mrr: 8650 },
  { month: 'Nov', mrr: 9420 },
  { month: 'Dec', mrr: 10480 },
];

export const MOCK_GROWTH_SERIES = [
  { month: 'Jul', active: 142, trials: 28 },
  { month: 'Aug', active: 158, trials: 34 },
  { month: 'Sep', active: 171, trials: 29 },
  { month: 'Oct', active: 189, trials: 41 },
  { month: 'Nov', active: 204, trials: 38 },
  { month: 'Dec', active: 224, trials: 46 },
];

export const MOCK_ACTIVITY_SERIES = [
  { label: 'Mon', logins: 168 },
  { label: 'Tue', logins: 194 },
  { label: 'Wed', logins: 212 },
  { label: 'Thu', logins: 186 },
  { label: 'Fri', logins: 201 },
  { label: 'Sat', logins: 118 },
  { label: 'Sun', logins: 109 },
];

export const MOCK_CUSTOMER_ACTIVITY = [
  { id: 'act-1', title: 'Started 7-day Professional free trial (demo)', time: '2 days ago', type: 'trial' },
  { id: 'act-2', title: 'Invoice INV-2026-1042 generated (demo preview)', time: '5 days ago', type: 'invoice' },
  { id: 'act-3', title: 'Updated workspace notification preferences', time: '1 week ago', type: 'settings' },
  { id: 'act-4', title: 'Signed in from desktop browser', time: '2 weeks ago', type: 'login' },
];

