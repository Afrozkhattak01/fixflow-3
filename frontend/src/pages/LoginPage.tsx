import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Wrench } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { ErrorAlert } from '../components/ErrorAlert';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { registeredEmail?: string; message?: string } | null;

  const [email, setEmail] = useState(state?.registeredEmail ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionMessage();
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-burgundy text-champagne shadow-card">
            <Wrench className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-burgundy">FixFlow</h1>
          <p className="mt-1 text-sm text-muted">Campus Maintenance &amp; Service Dispatch</p>
        </div>

        <div className="card p-7">
          <h2 className="text-lg font-semibold text-burgundy">Sign in to your account</h2>
          <p className="mt-1 text-sm text-muted">Enter your registered email and password.</p>

          <div className="mt-4 space-y-3">
            {sessionMessage && (
              <ErrorAlert message={sessionMessage} variant="info" onDismiss={clearSessionMessage} />
            )}
            {state?.message && !error && !sessionMessage && (
              <ErrorAlert message={state.message} variant="success" />
            )}
            {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="label-text">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                className="input-field"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="label-text">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                className="input-field"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            New requester?{' '}
            <Link to="/register" className="font-medium text-wine hover:text-burgundy hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
