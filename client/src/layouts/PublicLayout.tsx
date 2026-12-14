import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/contexts/AuthContext';

export const PublicLayout: React.FC = () => {
  const { user } = useAuth();

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'organizer' ? '/organizer' : '/app';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-[#C9A45C]/20 bg-[var(--bg-primary)]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo showTagline />

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${isActive ? 'text-white' : 'text-slate-400 hover:text-white'}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/events"
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${isActive ? 'text-white' : 'text-slate-400 hover:text-white'}`
              }
            >
              Discover Events
            </NavLink>
            <NavLink
              to="/categories"
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${isActive ? 'text-white' : 'text-slate-400 hover:text-white'}`
              }
            >
              Categories
            </NavLink>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <Link
                to={dashboardPath}
                className="rounded-xl bg-gradient-to-r from-[#C9A45C] to-[#9B7835] px-4 py-2 text-sm font-semibold text-[#101010] shadow-lg shadow-[#C9A45C]/20 hover:opacity-95"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-gradient-to-r from-[#C9A45C] to-[#9B7835] px-4 py-2 text-sm font-semibold text-[#101010] shadow-lg shadow-[#C9A45C]/20 hover:opacity-95"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-800/80 bg-[#050814] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo />
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} Eventora. Discover. Book. Experience.
          </p>
        </div>
      </footer>
    </div>
  );
};

