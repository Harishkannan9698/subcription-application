// Demo data only — illustrative pricing for UI preview. Not connected to Stripe.

export const MOCK_PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Simple subscription control for new projects and small teams.',
    monthlyPrice: 9,
    yearlyPrice: 90,
    highlighted: false,
    ctaLabel: 'Select Starter',
    features: [
      'Basic subscription management',
      'Basic usage tracking',
      '7-day free trial included',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    tagline: 'Best for growing SaaS teams focused on analytics and retention.',
    monthlyPrice: 19,
    yearlyPrice: 190,
    highlighted: true,
    badge: 'Recommended',
    ctaLabel: 'Select Professional',
    features: [
      'Advanced subscription management',
      'Detailed usage analytics',
      'Priority support',
      '7-day free trial included',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'Full platform capability with advanced analytics and dedicated support.',
    monthlyPrice: 49,
    yearlyPrice: 490,
    highlighted: false,
    ctaLabel: 'Select Enterprise',
    features: [
      'Advanced analytics',
      'Premium features',
      'Dedicated support',
      '7-day free trial included',
    ],
  },
];

export const MOCK_TESTIMONIALS = [
  {
    id: 'demo-1',
    quote:
      'Placeholder testimonial: This section illustrates where verified customer feedback about simplified billing workflows will appear once the platform launches.',
    author: 'Sample Operations Lead',
    company: 'Placeholder Co. (Demo)',
  },
  {
    id: 'demo-2',
    quote:
      'Placeholder testimonial: Future customer quotes can highlight clear trial tracking, invoice visibility, and churn alerts here.',
    author: 'Sample Product Manager',
    company: 'Example Studio (Demo)',
  },
  {
    id: 'demo-3',
    quote:
      'Placeholder testimonial: Replace this demo card with a real, approved user quote after pilot onboarding is completed.',
    author: 'Sample Founder',
    company: 'Demo Workspace Inc.',
  },
];

