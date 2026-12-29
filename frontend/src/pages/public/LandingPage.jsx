import {
  Activity,
  ArrowRight,
  Check,
  CreditCard,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardPreview } from '../../components/dashboard/DashboardPreview';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { MOCK_PLANS, MOCK_TESTIMONIALS } from '../../data/mockPlans';
import { formatCurrency } from '../../utils/formatters';

const FEATURES = [
  {
    icon: Layers,
    title: 'Smart Subscription Management',
    description:
      'Organize plans, trials, upgrades, and cancellations from one structured SaaS workspace.',
  },
  {
    icon: CreditCard,
    title: 'Automated Billing',
    description:
      'Keep billing schedules, payment statuses, and downloadable invoices clear for every subscriber.',
  },
  {
    icon: Activity,
    title: 'Customer Churn Monitoring',
    description:
      'Surface declining engagement and overdue renewals early with transparent risk scoring.',
  },
  {
    icon: Sparkles,
    title: 'AI Retention Recommendations',
    description:
      'Prepare timely retention offers and personalized outreach drafts when accounts show risk.',
  },
];

const HOW_IT_WORKS = [
  {
    step: 1,
    title: 'Choose a plan',
    description: 'Select Starter, Professional, or Enterprise based on your workspace needs.',
  },
  {
    step: 2,
    title: 'Start your free trial',
    description: 'Begin with a seven-day trial window to explore dashboards and billing previews.',
  },
  {
    step: 3,
    title: 'Manage your subscription',
    description: 'Track renewals, monitor billing history, and review invoices in one place.',
  },
  {
    step: 4,
    title: 'Get smarter customer insights',
    description: 'Identify at-risk accounts and review retention recommendations proactively.',
  },
];

export function LandingPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <Badge variant="primary" dot>
              AI-Powered Subscription Management Platform
            </Badge>

            <h1 className="heading-display">
              Subscriptions made simple.
              <br />
              <span className="heading-gradient">Growth made smarter.</span>
            </h1>

            <p className="hero-copy__desc">
              Manage subscriptions, track billing and discover smarter customer
              retention with SubscribeBox.
            </p>

            <div className="hero-copy__actions">
              <Link to="/register">
                <Button variant="primary" size="lg">
                  Start Free Trial
                  <ArrowRight size={17} aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/pricing">
                <Button variant="secondary" size="lg">
                  Explore Plans
                </Button>
              </Link>
            </div>

            <div className="hero-trust">
              <span className="hero-trust__item">
                <ShieldCheck size={15} color="#22C55E" aria-hidden="true" />
                7-day trial flow (demo)
              </span>
              <Link to="/customer" className="hero-trust__item" style={{ color: '#93C5FD' }}>
                Preview Customer Portal →
              </Link>
              <Link to="/admin" className="hero-trust__item" style={{ color: '#C4B5FD' }}>
                Preview Admin Console →
              </Link>
            </div>
          </div>

          <DashboardPreview />
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="section section--alt">
        <div className="container">
          <div className="section__header">
            <Badge variant="secondary">Platform Capabilities</Badge>
            <h2 className="heading-section">Everything needed to manage recurring revenue</h2>
            <p className="section__subtitle">
              Built to bring billing clarity, subscription control, and retention
              intelligence into a single clean workflow.
            </p>
          </div>

          <div className="feature-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} interactive>
                  <div className="feature-card__icon">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <h3 className="feature-card__title">{feature.title}</h3>
                  <p className="text-sm text-muted">{feature.description}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="about" className="section">
        <div className="container">
          <div className="section__header">
            <Badge variant="primary">How It Works</Badge>
            <h2 className="heading-section">From signup to retention insights in four steps</h2>
            <p className="section__subtitle">
              A straightforward workflow designed for both customers and SaaS administrators.
            </p>
          </div>

          <div className="steps-grid">
            {HOW_IT_WORKS.map((item) => (
              <Card key={item.step} compact>
                <div className="step-card__num">{item.step}</div>
                <h3 className="feature-card__title">
                  Step {item.step}: {item.title}
                </h3>
                <p className="text-sm text-muted">{item.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="section section--alt">
        <div className="container">
          <div className="section__header">
            <Badge variant="warning">Illustrative Demo Pricing</Badge>
            <h2 className="heading-section">Simple, transparent plans</h2>
            <p className="section__subtitle">
              All plans include a 7-day free trial. View full plan details to start
              a subscription checkout in Stripe Test Mode.
            </p>
          </div>

          <div className="pricing-grid">
            {MOCK_PLANS.map((plan) => (
              <Card
                key={plan.id}
                highlighted={plan.highlighted}
                interactive={!plan.highlighted}
              >
                <div className="pricing-card">
                  <div className="row-between">
                    <h3 className="card__title">{plan.name}</h3>
                    {plan.badge ? <Badge variant="primary">{plan.badge}</Badge> : null}
                  </div>
                  <p className="text-sm text-muted">{plan.tagline}</p>
                  <div className="pricing-card__price-row">
                    <span className="pricing-card__price">
                      {formatCurrency(plan.monthlyPrice)}
                    </span>
                    <span className="text-sm text-muted">/month (demo)</span>
                  </div>
                  <ul className="pricing-card__features">
                    {plan.features.slice(0, 3).map((feature) => (
                      <li key={feature} className="pricing-card__feature">
                        <Check size={16} className="pricing-card__check" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to="/pricing">
                    <Button
                      variant={plan.highlighted ? 'primary' : 'secondary'}
                      fullWidth
                    >
                      View {plan.name} Details
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Placeholder Testimonials */}
      <section className="section">
        <div className="container">
          <div className="section__header">
            <Badge variant="neutral">Placeholder Content · Demo Only</Badge>
            <h2 className="heading-section">Customer feedback preview</h2>
            <p className="section__subtitle">
              These cards use clearly marked placeholder text — no real customer
              endorsements are claimed at this stage.
            </p>
          </div>

          <div className="grid-3">
            {MOCK_TESTIMONIALS.map((item) => (
              <Card key={item.id} compact>
                <div className="testimonial-card">
                  <p className="testimonial-card__quote">&ldquo;{item.quote}&rdquo;</p>
                  <div>
                    <div className="text-sm font-semibold">{item.author}</div>
                    <div className="text-xs text-muted">{item.company}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-panel">
            <h2 className="heading-section">Ready to simplify your subscriptions?</h2>
            <p className="section__subtitle" style={{ maxWidth: '34rem' }}>
              Explore the complete SubscribeBox frontend experience across public,
              customer, and admin demo dashboards.
            </p>
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <Link to="/register">
                <Button variant="primary" size="lg">
                  Start Free Trial
                </Button>
              </Link>
              <Link to="/admin">
                <Button variant="outline" size="lg">
                  Open Admin Demo
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

