import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export function RegisterPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { register, isAuthenticated, isLoading, user } = useAuth();
  const { showToast } = useToast();

  if (!isLoading && isAuthenticated && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/customer'} replace />;
  }

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (formError) setFormError('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Please enter your full name (at least 2 characters).';
    }
    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password || form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }
    if (!form.confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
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
    const result = await register({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
    });
    setLoading(false);

    if (!result.success) {
      if (Object.keys(result.fieldErrors || {}).length > 0) {
        setErrors((prev) => ({ ...prev, ...result.fieldErrors }));
      }
      setFormError(result.message || 'Registration failed. Please try again.');
      return;
    }

    showToast({
      title: 'Account has been created',
      message: `Welcome to SubscribeBox, ${result.user.name}!`,
      variant: 'success',
    });

    navigate('/customer', { replace: true });
  };

  return (
    <Card className="auth-card">
      <div className="stack-sm" style={{ marginBottom: '1.5rem' }}>
        <h1 className="heading-page">Create your account</h1>
        <p className="text-sm text-muted">
          Register as a customer to access your SubscribeBox workspace.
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
          id="reg-name"
          type="text"
          label="Full name"
          placeholder="Aarav Patel"
          value={form.name}
          onChange={(event) => updateField('name', event.target.value)}
          error={errors.name}
          leftIcon={<User size={16} aria-hidden="true" />}
          autoComplete="name"
        />

        <Input
          id="reg-email"
          type="email"
          label="Email address"
          placeholder="you@example.com"
          value={form.email}
          onChange={(event) => updateField('email', event.target.value)}
          error={errors.email}
          leftIcon={<Mail size={16} aria-hidden="true" />}
          autoComplete="email"
        />

        <Input
          id="reg-password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          placeholder="Minimum 8 characters"
          value={form.password}
          onChange={(event) => updateField('password', event.target.value)}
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
          autoComplete="new-password"
        />

        <Input
          id="reg-confirm"
          type={showConfirm ? 'text' : 'password'}
          label="Confirm password"
          placeholder="Re-enter your password"
          value={form.confirmPassword}
          onChange={(event) => updateField('confirmPassword', event.target.value)}
          error={errors.confirmPassword}
          leftIcon={<Lock size={16} aria-hidden="true" />}
          rightSlot={
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              onClick={() => setShowConfirm((prev) => !prev)}
            >
              {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
          autoComplete="new-password"
        />

        <Button type="submit" variant="primary" fullWidth loading={loading}>
          {loading ? 'Creating account...' : 'Create Customer Account'}
        </Button>
      </form>

      <p className="text-sm text-muted" style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ color: '#C4B5FD', fontWeight: 600 }}>
          Sign in
        </Link>
      </p>
    </Card>
  );
}
