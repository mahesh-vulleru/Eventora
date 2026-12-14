import React from 'react';
import { Grid2x2 } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';

export const CategoriesPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Event Categories</h1>
        <p className="mt-2 text-sm text-slate-400">
          Browse by Music, Tech, Workshops, Sports, and Arts.
        </p>
      </div>
      <EmptyState
        icon={Grid2x2}
        title="Categories Directory Ready"
        description="Connect GET /api/v1/categories to populate dynamic event categories and counts."
      />
    </div>
  );
};

