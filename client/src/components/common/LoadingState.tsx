import React from 'react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => {
  return (
    <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-10 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      <p className="mt-3 text-sm text-slate-400">{label}</p>
    </div>
  );
};
