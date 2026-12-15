import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}

export const StatCard: React.FC<StatCardProps> = ({ label, value, hint, icon: Icon }) => {
  return (
    <div className="editorial-card rounded-2xl p-5 transition-all hover:border-[#C26D4A]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-[#5E5A52]">{label}</p>
          <p className="mt-2 text-2xl font-bold text-[#1A1A1A] tabular-nums">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF6EE] text-[#1B3B2B] border border-[#E5DEC9]">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-3 text-xs text-[#5E5A52]">{hint}</p>
    </div>
  );
};
