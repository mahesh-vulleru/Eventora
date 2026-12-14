import React, { useState } from 'react';
import { Building2, ShieldCheck, Ticket } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';

export const LoginPage: React.FC = () => {
  const { login, loginAsDemoRole } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const user = await login({ email, password });
      const dashboardPath =
        user.role === 'admin' ? '/admin' : user.role === 'organizer' ? '/organizer' : '/app';
      navigate(dashboardPath);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = (role: 'customer' | 'organizer' | 'admin', path: string) => {
    loginAsDemoRole(role);
    navigate(path);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md items-center px-4 py-12">
      <div className="glass-card w-full rounded-2xl p-8">
        <div className="text-center">
          <BrandLogo showTagline />
          <h1 className="mt-6 text-2xl font-bold text-white">Sign in to Eventora</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in to your customer account to manage your events and bookings.
          </p>
        </div>

        <form className="mt-8 space-y-4" onSubmit={handleLogin}>
          <label className="block text-sm font-medium text-slate-300">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-indigo-400"
            />
          </label>
          <label className="block text-sm font-medium text-slate-300">
            Password
            <input
              type="password"
              autoComplete="current-password"
              maxLength={72}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-indigo-400"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-8 space-y-3 border-t border-[#C9A45C]/25 pt-6">
          <div className="text-center">
            <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#C9A45C]">
              Dashboard Previews
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Explore role-specific suites with protected routing
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleDemoLogin('customer', '/app')}
            className="flex w-full items-start gap-3 rounded-xl border border-[#C9A45C]/30 bg-[#1A1713]/80 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C9A45C]/60 hover:bg-[#29251F]/80"
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C9A45C]/15 text-[#C9A45C]">
              <Ticket className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Customer Dashboard (/app)</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Upcoming events, bookings, favorites, recently viewed events, and QR tickets.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleDemoLogin('organizer', '/organizer')}
            className="flex w-full items-start gap-3 rounded-xl border border-[#C9A45C]/30 bg-[#1A1713]/80 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C9A45C]/60 hover:bg-[#29251F]/80"
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C9A45C]/15 text-[#C9A45C]">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Organizer Dashboard (/organizer)</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Total events, published events, pending approvals, draft events, and tickets sold.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleDemoLogin('admin', '/admin')}
            className="flex w-full items-start gap-3 rounded-xl border border-[#C9A45C]/30 bg-[#1A1713]/80 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#C9A45C]/60 hover:bg-[#29251F]/80"
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C9A45C]/15 text-[#C9A45C]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Administrator Dashboard (/admin)</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Total users, organizers, events, bookings, platform revenue, and analytics.
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

