import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

export interface TicketPricingConfig {
  _id: string;
  eventId: string;
  name: string;
  price: number;
  currency: string;
  quantityTotal: number;
  quantitySold: number;
  maxPerOrder: number;
  salesStartAt?: string | null;
  salesEndAt?: string | null;
  isActive: boolean;
}

interface TicketPricingFormProps {
  category: TicketPricingConfig;
  onUpdated?: (updated: TicketPricingConfig) => void;
}

const toLocalInputValue = (iso?: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

export const TicketPricingForm: React.FC<TicketPricingFormProps> = ({
  category,
  onUpdated,
}) => {
  const queryClient = useQueryClient();
  const [price, setPrice] = useState(String(category.price));
  const [currency, setCurrency] = useState(category.currency || 'INR');
  const [quantityTotal, setQuantityTotal] = useState(String(category.quantityTotal));
  const [maxPerOrder, setMaxPerOrder] = useState(String(category.maxPerOrder || 10));
  const [salesStartAt, setSalesStartAt] = useState(toLocalInputValue(category.salesStartAt));
  const [salesEndAt, setSalesEndAt] = useState(toLocalInputValue(category.salesEndAt));
  const [isActive, setIsActive] = useState(category.isActive);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const numericPrice = Number(price);
      const numericCapacity = Number(quantityTotal);
      const numericLimit = Number(maxPerOrder);

      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        throw new Error('Ticket price must be 0 or greater.');
      }
      if (!Number.isInteger(numericCapacity) || numericCapacity < Math.max(1, category.quantitySold)) {
        throw new Error(
          `Capacity must be at least ${Math.max(1, category.quantitySold)} (already sold: ${category.quantitySold}).`
        );
      }
      if (!Number.isInteger(numericLimit) || numericLimit < 1 || numericLimit > 50) {
        throw new Error('Max purchase limit per order must be between 1 and 50.');
      }
      if (salesStartAt && salesEndAt) {
        if (new Date(salesEndAt).getTime() <= new Date(salesStartAt).getTime()) {
          throw new Error('Sales end date/time must be after sales start date/time.');
        }
      }

      const { data } = await apiClient.patch<ApiResponse<TicketPricingConfig>>(
        `/tickets/types/${encodeURIComponent(category._id)}/pricing`,
        {
          price: numericPrice,
          currency,
          quantityTotal: numericCapacity,
          maxPerOrder: numericLimit,
          salesStartAt: salesStartAt ? new Date(salesStartAt).toISOString() : null,
          salesEndAt: salesEndAt ? new Date(salesEndAt).toISOString() : null,
          isActive,
        }
      );
      if (!data.data) {
        throw new Error(data.message || 'Pricing settings were not updated.');
      }
      return data.data;
    },
    onSuccess: async (updated) => {
      setValidationError(null);
      setSavedNotice(`Saved pricing for "${updated.name}".`);
      onUpdated?.(updated);
      await queryClient.invalidateQueries({
        queryKey: ['organizer-ticket-categories', category.eventId],
      });
    },
    onError: (err: Error) => {
      setSavedNotice(null);
      setValidationError(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setValidationError(null);
    setSavedNotice(null);
    updateMutation.mutate();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 text-xs"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold text-white">Pricing &amp; Sales Window — {category.name}</span>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-indigo-500"
          />
          On Sale
        </label>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-rose-300"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-emerald-300"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-slate-400">Price</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
          >
            <option value="INR">INR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-slate-400">
            Capacity (min {Math.max(1, category.quantitySold)})
          </label>
          <input
            type="number"
            min={Math.max(1, category.quantitySold)}
            value={quantityTotal}
            onChange={(e) => setQuantityTotal(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Max / Order</label>
          <input
            type="number"
            min={1}
            max={50}
            value={maxPerOrder}
            onChange={(e) => setMaxPerOrder(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-slate-400">Sales Start (optional)</label>
          <input
            type="datetime-local"
            value={salesStartAt}
            onChange={(e) => setSalesStartAt(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Sales End (optional)</label>
          <input
            type="datetime-local"
            value={salesEndAt}
            onChange={(e) => setSalesEndAt(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Save Pricing
        </button>
      </div>
    </form>
  );
};
