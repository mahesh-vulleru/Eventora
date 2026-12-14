import React from 'react';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';

interface SectionPlaceholderProps {
  title: string;
  subtitle: string;
  endpoint: string;
  owner: string;
}

export const SectionPlaceholder: React.FC<SectionPlaceholderProps> = ({
  title,
  subtitle,
  endpoint,
  owner,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
      </div>
      <IntegrationReadyCard
        title={`${title} Module`}
        description="This section is scaffolded and ready for feature implementation and backend API integration."
        endpoint={endpoint}
        owner={owner}
      />
    </div>
  );
};

