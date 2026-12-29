import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login, isAuthenticated, isLoading, user } = useAuth();
  const { showToast } = useToast();

  if (!isLoading && isAuthenticated && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/customer'} replace />;
  }

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password) {
      nextErrors.password = 'Password is required.';
    }
    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const result = await login({
      email: form.email.trim(),
      password: form.password,
    });
    setLoading(false);

    if (!result.success) {
      if (Object.keys(result.fieldErrors || {}).length > 0) {
        setErrors(result.fieldErrors);
      }
      setFormError(result.message || 'Invalid email or password.');
      return;
    }

    showToast({
      title: 'Welcome back',
      message: `Signed in as ${result.user.name} (${result.user.role}).`,
      variant: 'success',
    });

    const destination = result.user.role === 'admin' ? '/admin' : '/customer';
    navigate(destination, { replace: true });
  };

  return (
    <Card className="auth-card">
      <div className="stack-sm" style={{ marginBottom: '1.5rem' }}>
        <h1 className="heading-page">Welcome back</h1>
        <p className="text-sm text-muted">
          Sign in to access your SubscribeBox workspace.
        </p>
      </div>

      {formError ? (
        <div
          className="demo-alert"
          role="alert"
          style={{
            marginBottom: '1rem',
            backgroundColor: 'var(--color-danger-soft)',
            borderColor: 'rgba(239, 68, 68, 0.35)',
            color: '#FCA5A5',
          }}
        >
          <AlertCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{formError}</span>
        </div>
      ) : null}

      <form className="stack" onSubmit={handleSubmit} noValidate>
        <Input
          id="login-email"
          type="email"
          label="Email address"
          placeholder="you@example.com"
          value={form.email}
          onChange={(event) => {
            setForm((prev) => ({ ...prev, email: event.target.value }));
            if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
            if (formError) setFormError('');
          }}
          error={errors.email}
          leftIcon={<Mail size={16} aria-hidden="true" />}
          autoComplete="email"
        />

        <Input
          id="login-password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          placeholder="Enter your password"
          value={form.password}
          onChange={(event) => {
            setForm((prev) => ({ ...prev, password: event.target.value }));
            if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
            if (formError) setFormError('');
          }}
          error={errors.password}
          leftIcon={<Lock size={16} aria-hidden="true" />}
          rightSlot={
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
          autoComplete="current-password"
        />

        <div className="row-between text-xs">
          <span className="text-muted">Protected with JWT &amp; bcrypt</span>
          <Link to="/forgot-password" style={{ color: '#A78BFA', fontWeight: 500 }}>
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="primary" fullWidth loading={loading}>
          {loading ? 'Signing in...' : 'Login'}
        </Button>
      </form>

      <div className="auth-divider">OR</div>

      <Button
        variant="secondary"
        fullWidth
        onClick={() =>
          showToast({
            title: 'Google Sign-In Placeholder',
            message: 'OAuth integration is planned for a later step.',
            variant: 'info',
          })
        }
      >
        Continue with Google
      </Button>

      <p className="text-sm text-muted" style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        New to SubscribeBox?{' '}
        <Link to="/register" style={{ color: '#C4B5FD', fontWeight: 600 }}>
          Create an account
        </Link>
      </p>
    </Card>
  );
}
