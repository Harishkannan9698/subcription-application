import { useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { completeCustomerOnboarding } from '../../services/notificationService';

export function CustomerOnboardingModal({ isOpen, userName, onCompleted }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const finish = async (redirectTo = null) => {
    setSaving(true);
    try {
      await completeCustomerOnboarding();
      if (onCompleted) await onCompleted();
    } catch {
      // Allow user to proceed even if network briefly fails.
      if (onCompleted) onCompleted();
    } finally {
      setSaving(false);
    }
    if (redirectTo) {
      navigate(redirectTo);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => finish(null)}
      title={`Welcome to SubscribeBox${userName ? `, ${userName}` : ''}`}
      subtitle={`Step ${step} of 3 · Optional quick setup`}
      footer={
        <div className="row-between" style={{ width: '100%' }}>
          <Button variant="ghost" size="sm" onClick={() => finish(null)} disabled={saving}>
            Skip for now
          </Button>
          <div className="row-wrap" style={{ gap: '0.5rem' }}>
            {step > 1 ? (
              <Button variant="secondary" size="sm" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            ) : null}
            {step < 3 ? (
              <Button variant="primary" size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
                <ArrowRight size={14} aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="primary" size="sm" loading={saving} onClick={() => finish(null)}>
                Go to Dashboard
              </Button>
            )}
          </div>
        </div>
      }
    >
      {step === 1 ? (
        <div className="stack-sm">
          <Badge variant="primary">Getting Started</Badge>
          <p className="text-sm text-muted">
            SubscribeBox helps you manage your subscription plan, track invoices and
            billing history, and review account activity in one secure portal.
          </p>
          <div className="preview-list__item">
            <span className="text-sm">Transparent 7-day free trial (Stripe Test Mode)</span>
            <CheckCircle2 size={16} color="#22C55E" aria-hidden="true" />
          </div>
          <div className="preview-list__item">
            <span className="text-sm">Cancel, resume, or switch plans anytime</span>
            <CheckCircle2 size={16} color="#22C55E" aria-hidden="true" />
          </div>
        </div>
      ) : step === 2 ? (
        <div className="stack-sm">
          <Badge variant="secondary">Choose a Plan (Optional)</Badge>
          <p className="text-sm text-muted">
            Explore Starter ($9/mo), Professional ($19/mo), or Enterprise ($49/mo).
            You are never charged without explicitly completing Stripe Checkout.
          </p>
          <div>
            <Button
              variant="secondary"
              size="sm"
              loading={saving}
              onClick={() => finish('/pricing')}
            >
              <Sparkles size={14} aria-hidden="true" />
              Explore Plans &amp; Start Trial
            </Button>
          </div>
        </div>
      ) : (
        <div className="stack-sm">
          <Badge variant="success">You&apos;re Ready</Badge>
          <p className="text-sm text-muted">
            Use the sidebar to check your subscription status, download Stripe-hosted
            invoice PDFs, and manage your email preferences. This welcome guide will
            not repeat once dismissed.
          </p>
        </div>
      )}
    </Modal>
  );
}

