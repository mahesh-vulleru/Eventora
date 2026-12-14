import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import type { UserRole } from '@/types';

export const LoginPage: React.FC = () => {
  const { loginAsDemoRole } = useAuth();
  const navigate = useNavigate();

  const handleDemoLogin = (role: UserRole, path: string) => {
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
            Select a role below to preview the Phase 1 dashboard shells.
          </p>
        </div>

        <div className="mt-8 space-y-3">
          <button
            type="button"
            onClick={() => handleDemoLogin('customer', '/app')}
            className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 hover:opacity-95"
          >
            Continue as Customer (/app)
          </button>
          <button
            type="button"
            onClick={() => handleDemoLogin('organizer', '/organizer')}
            className="w-full rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/20"
          >
            Continue as Organizer (/organizer)
          </button>
          <button
            type="button"
            onClick={() => handleDemoLogin('admin', '/admin')}
            className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500"
          >
            Continue as Administrator (/admin)
          </button>
        </div>
      </div>
    </div>
  );
};

