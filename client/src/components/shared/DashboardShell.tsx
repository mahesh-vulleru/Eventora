import React, { useState } from 'react';
import { Bell, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/utils/cn';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

interface DashboardShellProps {
  roleLabel: string;
  navItems: NavItem[];
  profileSubtitle: string;
  variant?: 'customer' | 'organizer' | 'admin';
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  roleLabel,
  navItems,
  profileSubtitle,
  variant = 'customer',
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarTheme =
    variant === 'organizer'
      ? 'bg-[#1B3B2B] text-[#FAF6EE] border-[#132B1F]'
      : variant === 'admin'
        ? 'bg-[#13293D] text-[#FAF6EE] border-[#0D1E2E]'
        : 'bg-white text-[#1A1A1A] border-[#E5DEC9]';

  const navActiveTheme =
    variant === 'customer'
      ? 'bg-[#1B3B2B] text-white'
      : 'bg-white/15 text-white border border-white/20';

  const navIdleTheme =
    variant === 'customer'
      ? 'text-[#5E5A52] hover:bg-[#FAF6EE] hover:text-[#1A1A1A]'
      : 'text-white/75 hover:bg-white/10 hover:text-white';

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1A1A1A] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 border-r transition-transform duration-200 lg:static lg:translate-x-0',
          sidebarTheme,
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-current/10 px-5">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 opacity-75 hover:opacity-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4">
          <span className="inline-flex rounded-full bg-current/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider">
            {roleLabel}
          </span>
        </div>

        <nav className="space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive ? navActiveTheme : navIdleTheme
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5DEC9] bg-[#FAF6EE]/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-[#5E5A52] hover:bg-[#E5DEC9]/40 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-[#1A1A1A]">{roleLabel}</p>
              <p className="text-xs text-[#5E5A52]">{profileSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="relative rounded-xl border border-[#E5DEC9] bg-white p-2 text-[#5E5A52] hover:text-[#1A1A1A]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#C26D4A]" />
            </button>

            <div className="flex items-center gap-2.5 rounded-xl border border-[#E5DEC9] bg-white px-3 py-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1B3B2B] text-xs font-bold text-white">
                {user?.name?.charAt(0) ?? 'E'}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-medium text-[#1A1A1A]">{user?.name ?? 'Demo User'}</p>
                <p className="text-[11px] text-[#5E5A52]">{user?.email ?? 'demo@eventora.app'}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-1 rounded-lg p-1 text-[#5E5A52] hover:text-rose-600"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
