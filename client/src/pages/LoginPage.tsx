import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button, Card } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-blue to-accent-purple shadow-glow">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink">
            Welcome back to LifeOS
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Sign in to your personal AI operating system
          </p>
        </div>

        <Card padding="lg" className="border-border-subtle">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-accent-coral/35 bg-accent-coral/10 px-3.5 py-2.5 text-xs font-medium text-accent-coral"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-ink-muted"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="demo@lifeos.dev"
                className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-ink-muted"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-400">
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="font-medium text-accent-blue hover:text-blue-400"
            >
              Create one
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

