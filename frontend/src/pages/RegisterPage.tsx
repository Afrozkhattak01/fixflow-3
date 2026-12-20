import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Wrench } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { ErrorAlert } from '../components/ErrorAlert';
import { useAuth } from '../context/AuthContext';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register(fullName, email, password);
      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: user.email,
          message: 'Account created successfully as a REQUESTER. Please sign in to continue.',
        },
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed.'));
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
          <p className="mt-1 text-sm text-muted">Register a Requester Account</p>
        </div>

        <div className="card p-7">
          <h2 className="text-lg font-semibold text-burgundy">Create Account</h2>
          <p className="mt-1 text-sm text-muted">
            Public registration creates a <span className="font-medium text-ink">REQUESTER</span>{' '}
            account. Technician and dispatcher accounts are managed by the system administrator.
          </p>

          {error && (
            <div className="mt-4">
              <ErrorAlert message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="fullName" className="label-text">
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                required
                minLength={3}
                maxLength={80}
                className="input-field"
                placeholder="e.g. Ayesha Khan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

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
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                className="input-field"
                placeholder="At least 8 chars with letter and digit"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="mt-1 text-xs text-muted">
                8–72 characters, must contain at least one letter and one number.
              </p>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Creating account...' : 'Register'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-wine hover:text-burgundy hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
