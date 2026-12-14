import React from 'react';

export const BookingListSkeleton: React.FC = () => {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((item) => (
        <div key={item} className="glass-card animate-pulse rounded-2xl p-5">
          <div className="h-4 w-32 rounded bg-slate-800/70" />
          <div className="mt-3 h-6 w-2/3 rounded bg-slate-800/70" />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="h-3 w-40 rounded bg-slate-800/60" />
            <div className="h-3 w-36 rounded bg-slate-800/60" />
          </div>
        </div>
      ))}
    </div>
  );
};
