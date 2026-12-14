import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';

export const RegisterPage: React.FC = () => {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md items-center px-4 py-12">
      <div className="glass-card w-full rounded-2xl p-8 text-center">
        <BrandLogo showTagline />
        <h1 className="mt-6 text-2xl font-bold text-white">Create Account</h1>
        <p className="mt-2 text-sm text-slate-400">
          Registration form foundation ready for <code className="text-indigo-300">POST /api/v1/auth/register</code>.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block w-full rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white"
        >
          Go to Role Demo Login
        </Link>
      </div>
    </div>
  );
};

