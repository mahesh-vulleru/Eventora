import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Plus, SlidersHorizontal, Ticket, Trash2 } from 'lucide-react';
import { TicketPricingForm } from '@/components/organizer/TicketPricingForm';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

const PRESET_CATEGORIES = ['VIP', 'Premium', 'General Admission'] as const;

export interface OrganizerTicketCategory {
  _id: string;
  eventId: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  quantityTotal: number;
  quantitySold: number;
  maxPerOrder: number;
  salesStartAt?: string | null;
  salesEndAt?: string | null;
  isActive: boolean;
}

interface TicketCategoriesSectionProps {
  eventId: string;
  eventTitle: string;
}

export const TicketCategoriesSection: React.FC<TicketCategoriesSectionProps> = ({
  eventId,
  eventTitle,
}) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState('General Admission');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('499');
  const [currency, setCurrency] = useState('INR');
  const [quantityTotal, setQuantityTotal] = useState('100');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [editingPricingId, setEditingPricingId] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['organizer-ticket-categories', eventId],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<OrganizerTicketCategory[]>>(
        `/tickets/event/${encodeURIComponent(eventId)}`
      );
      if (!data.data) {
        throw new Error(data.message || 'Failed to load ticket categories.');
      }
      return data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const numericPrice = Number(price);
      const numericQty = Number(quantityTotal);
      if (!name.trim() || name.trim().length < 2) {
        throw new Error('Ticket category name must be at least 2 characters.');
      }
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        throw new Error('Price must be 0 or greater.');
      }
      if (!Number.isInteger(numericQty) || numericQty < 1) {
        throw new Error('Total capacity must be at least 1.');
      }

      const { data } = await apiClient.post<ApiResponse<OrganizerTicketCategory>>(
        `/tickets/event/${encodeURIComponent(eventId)}`,
        {
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          price: numericPrice,
          currency,
          quantityTotal: numericQty,
          isActive,
        }
      );
      if (!data.data) {
        throw new Error(data.message || 'Ticket category could not be created.');
      }
      return data.data;
    },
    onSuccess: async (created) => {
      setFormError(null);
      setSuccessMsg(`Added "${created.name}" category.`);
      setDescription('');
      await queryClient.invalidateQueries({
        queryKey: ['organizer-ticket-categories', eventId],
      });
    },
    onError: (err: Error) => {
      setSuccessMsg(null);
      setFormError(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (ticketTypeId: string) => {
      await apiClient.delete(`/tickets/types/${encodeURIComponent(ticketTypeId)}`);
    },
    onSuccess: async () => {
      setFormError(null);
      await queryClient.invalidateQueries({
        queryKey: ['organizer-ticket-categories', eventId],
      });
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    createMutation.mutate();
  };

  return (
    <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
        <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ticket Categories — {eventTitle}</span>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {categoriesQuery.isPending ? (
        <p className="text-xs text-slate-400">Loading ticket categories...</p>
      ) : categoriesQuery.isError ? (
        <p role="alert" className="text-xs text-rose-400">
          {categoriesQuery.error.message}
        </p>
      ) : categoriesQuery.data.length === 0 ? (
        <p className="text-xs text-slate-400">
          No ticket categories configured yet. Add VIP, Premium, General Admission, or a custom tier below.
        </p>
      ) : (
        <div className="space-y-2">
          {categoriesQuery.data.map((cat) => (
            <div key={cat._id} className="space-y-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2.5 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{cat.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        cat.isActive
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {cat.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-400">
                    {cat.currency} {cat.price} • {cat.quantitySold}/{cat.quantityTotal} sold • max{' '}
                    {cat.maxPerOrder}/order
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPricingId((prev) => (prev === cat._id ? null : cat._id))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-[11px] font-medium text-indigo-300 hover:border-indigo-400"
                  >
                    <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                    {editingPricingId === cat._id ? 'Close' : 'Pricing'}
                  </button>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending || cat.quantitySold > 0}
                    onClick={() => deleteMutation.mutate(cat._id)}
                    title={
                      cat.quantitySold > 0
                        ? 'Categories with sold tickets cannot be deleted'
                        : `Delete ${cat.name}`
                    }
                    aria-label={`Delete ${cat.name} category`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {editingPricingId === cat._id && <TicketPricingForm category={cat} />}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400">Quick presets:</span>
          {PRESET_CATEGORIES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setName(preset)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                name === preset
                  ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                  : 'border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name *"
            aria-label="Ticket category name"
            className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price"
            aria-label="Ticket price"
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <input
            type="number"
            min={1}
            value={quantityTotal}
            onChange={(e) => setQuantityTotal(e.target.value)}
            placeholder="Capacity"
            aria-label="Ticket capacity"
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Perks / description (optional)"
            aria-label="Ticket category description"
            className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="Currency"
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
          >
            <option value="INR">INR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-indigo-500"
            />
            Active
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            {createMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Add Category
          </button>
        </div>
      </form>
    </div>
  );
};
