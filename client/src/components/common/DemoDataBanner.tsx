import React from 'react';
import { FlaskConical } from 'lucide-react';
import { IS_DEMO_MODE } from '@/config/demoMode';

export const DemoDataBanner: React.FC = () => {
  if (!IS_DEMO_MODE) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-900"
    >
      <FlaskConical className="h-3.5 w-3.5" />
      <span>DEMO DATA MODE ACTIVE — Sample records only (not real transactions)</span>
    </div>
  );
};
