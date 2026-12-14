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
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E5C88B] via-[#C9A45C] to-[#8C6D32] shadow-lg shadow-[#C9A45C]/20 transition-transform group-hover:scale-105">
        <Sparkles className="h-5 w-5 text-[#101010]" />
      </div>
      <div className="flex flex-col">
        <span className="font-serif-luxury text-xl font-bold tracking-tight">Eventora</span>
        {showTagline && (
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#C9A45C]">
            Discover. Book. Experience.
          </span>
        )}
      </div>
    </Link>
  );
};
