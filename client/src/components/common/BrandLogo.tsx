import React from 'react';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ to = '/', showTagline = false }) => {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 via-indigo-500 to-cyan-400 shadow-lg shadow-indigo-500/25 transition-transform group-hover:scale-105">
        <Sparkles className="h-5 w-5 text-white" />
      </div>
      <div className="flex flex-col">
        <span className="text-lg font-bold tracking-tight text-white">Eventora</span>
        {showTagline && (
          <span className="text-[10px] font-medium uppercase tracking-widest text-indigo-300/80">
            Discover. Book. Experience.
          </span>
        )}
      </div>
    </Link>
  );
};

