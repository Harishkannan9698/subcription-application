import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    setError('');
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 600);
  };

  return (
    <Card className="auth-card">
      {submitted ? (
        <div className="stack" style={{ textAlign: 'center', alignItems: 'center' }}>
          <span className="stat-card__icon stat-card__icon--success">
            <CheckCircle2 size={22} aria-hidden="true" />
          </span>
          <h1 className="heading-page">Check your inbox (Demo)</h1>
          <p className="text-sm text-muted">
            If email delivery were connected, a password reset link would be sent to{' '}
            <strong style={{ color: '#F8FAFC' }}>{email}</strong>.
          </p>
          <Link to="/login" style={{ width: '100%' }}>
            <Button variant="primary" fullWidth>
              Return to Login
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="stack-sm" style={{ marginBottom: '1.5rem' }}>
            <h1 className="heading-page">Reset password</h1>
            <p className="text-sm text-muted">
              Enter your email address to preview the password reset workflow.
            </p>
          </div>

          <form className="stack" onSubmit={handleSubmit} noValidate>
            <Input
              id="forgot-email"
              type="email"
              label="Email address"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError('');
              }}
              error={error}
              leftIcon={<Mail size={16} aria-hidden="true" />}
              autoComplete="email"
            />

            <Button type="submit" variant="primary" fullWidth loading={loading}>
              {loading ? 'Sending preview...' : 'Send Reset Link'}
            </Button>
          </form>

          <p className="text-sm text-muted" style={{ marginTop: '1.5rem', textAlign: 'center' }}>
            <Link
              to="/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: '#C4B5FD',
                fontWeight: 500,
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to Login
            </Link>
          </p>
        </>
      )}
    </Card>
  );
}

