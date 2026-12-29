// Demo data only — static mock AI retention recommendations for UI preview.
// Gemini API integration will be implemented in a later stage.

export const MOCK_RETENTION_RECOMMENDATIONS = [
  {
    id: 'ret_01',
    customerId: 'cus_110',
    customerName: 'Hana Takahashi',
    plan: 'Enterprise',
    churnScore: 86,
    riskReasons: [
      'No login for 18 days',
      'Renewal payment failed',
      '64% drop in monthly usage',
    ],
    recommendation:
      'Trigger a proactive outreach email offering a quick payment retry link and a 15-minute account check-in to address unused features.',
    suggestedOffer: '20% discount for the next 2 billing cycles + guided onboarding session',
    message: `Hi Hana,

We noticed your Komo Systems workspace hasn't been active recently and your latest renewal invoice didn't go through. We'd love to help get everything running smoothly again.

If there's anything slowing your team down, we can schedule a quick 15-minute check-in — and we're happy to offer 20% off your next two billing cycles as a thank-you for staying with SubscribeBox.

Best regards,
SubscribeBox Customer Team (Demo Draft)`,
    alternatives: [
      {
        recommendation:
          'Offer a temporary downgrade to the Professional plan while the team resets priorities, avoiding full cancellation.',
        suggestedOffer: '1-month pause or downgrade with data preserved',
        message: `Hi Hana,

If Enterprise feels larger than what your team needs right now, we can move Komo Systems to our Professional plan with zero data loss — or pause billing for 30 days while you regroup.

Let us know what works best for you!

Best regards,
SubscribeBox Customer Team (Demo Draft)`,
      },
    ],
  },
  {
    id: 'ret_02',
    customerId: 'cus_104',
    customerName: 'Sofia Alvarez',
    plan: 'Professional',
    churnScore: 78,
    riskReasons: [
      'Invoice currently past due',
      'Active seats dropped from 5 to 1',
      'No login in 14 days',
    ],
    recommendation:
      'Send a friendly billing reminder paired with a seat-optimization suggestion so the account reflects current team usage.',
    suggestedOffer: 'Waive late retry penalty + 1 free month when switching to yearly',
    message: `Hi Sofia,

We noticed Veridian Analytics has a past-due invoice and fewer active seats this month. We'd love to help right-size your plan so you only pay for what your team actually uses.

Reply anytime if you'd like us to share a fresh payment link or discuss annual savings.

Warmly,
SubscribeBox Customer Team (Demo Draft)`,
    alternatives: [
      {
        recommendation:
          'Share a short recap of time saved through automated billing reports and invite feedback on missing features.',
        suggestedOffer: '14-day grace period on current invoice',
        message: `Hi Sofia,

To give your team extra breathing room, we've enabled a demo 14-day grace period while you review your SubscribeBox plan. Let us know if any feature gaps got in the way!

Warmly,
SubscribeBox Customer Team (Demo Draft)`,
      },
    ],
  },
  {
    id: 'ret_03',
    customerId: 'cus_103',
    customerName: 'Daniel Brooks',
    plan: 'Starter',
    churnScore: 46,
    riskReasons: [
      'Trial ending in a few days',
      'Onboarding checklist incomplete',
    ],
    recommendation:
      'Send a concise trial-extension prompt highlighting the two remaining setup steps before the trial window closes.',
    suggestedOffer: 'Extend free trial by 7 additional days',
    message: `Hi Daniel,

Your Starter trial for BrightPath Media is wrapping up soon! You're just a couple of steps away from seeing your full billing overview.

Reply here if you'd like an extra 7 days to finish testing SubscribeBox with your team.

Cheers,
SubscribeBox Customer Team (Demo Draft)`,
    alternatives: [
      {
        recommendation:
          'Offer a quick walkthrough video covering plan selection and invoice previews.',
        suggestedOffer: 'Guided setup checklist PDF',
        message: `Hi Daniel,

Want to get the most out of your final trial days? Here's a quick setup checklist designed to get your first subscription dashboard ready in under 5 minutes.

Cheers,
SubscribeBox Customer Team (Demo Draft)`,
      },
    ],
  },
];

