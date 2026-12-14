import React from 'react';
import { PlugZap } from 'lucide-react';

interface IntegrationReadyCardProps {
  title: string;
  description: string;
  endpoint: string;
  owner: string;
}

export const IntegrationReadyCard: React.FC<IntegrationReadyCardProps> = ({
  title,
  description,
  endpoint,
  owner,
}) => {
  return (
    <div className="glass-card rounded-2xl border border-dashed border-indigo-400/30 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
            <PlugZap className="h-4 w-4" />
          </div>
          <h3 className="text-base font-semibold text-white">{title}</h3>
        </div>
        <span className="rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300">
          Integration Ready • {owner}
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-400">{description}</p>
      <div className="mt-4 rounded-lg bg-slate-950/70 px-3 py-2 font-mono text-xs text-slate-300">
        {endpoint}
      </div>
    </div>
  );
};

