import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Ban,
  CalendarDays,
  CheckCircle2,
  Copy,
  Grid3X3,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  Ticket,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EmptyState } from '@/components/common/EmptyState';
import { TicketCategoriesSection } from '@/components/organizer/TicketCategoriesSection';
import { SeatConfigurationSection } from '@/components/organizer/SeatConfigurationSection';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CategoryItem {
  _id: string;
  name: string;
  slug: string;
}

interface OrganizerEventItem {
  _id: string;
  title: string;
  slug: string;
  categoryId?: string;
  summary?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  approvalStatus: 'pending' | 'approved' | 'rejected';
  venue?: {
    name?: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
    streamUrl?: string;
  };
}

const createEventFormSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    slug: z
      .string()
      .trim()
      .min(3, 'Slug must be at least 3 characters')
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only'),
    summary: z.string().trim().min(10, 'Summary must be at least 10 characters').max(500),
    description: z.string().trim().min(10, 'Description must be at least 10 characters'),
    categoryId: z.string().min(1, 'Please select a category'),
    startDate: z.string().min(1, 'Start date and time are required'),
    endDate: z.string().min(1, 'End date and time are required'),
    isOnline: z.boolean(),
    venueName: z.string().trim().min(1, 'Venue or platform name is required'),
    venueAddress: z.string().trim().optional(),
    venueCity: z.string().trim().optional(),
    venueCountry: z.string().trim().optional(),
    streamUrl: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      const start = new Date(data.startDate).getTime();
      const end = new Date(data.endDate).getTime();
      return Number.isFinite(start) && Number.isFinite(end) && end > start;
    },
    {
      message: 'End date and time must be after start date and time',
      path: ['endDate'],
    }
  )
  .refine(
    (data) => {
      if (!data.isOnline || !data.streamUrl) return true;
      try {
        new URL(data.streamUrl);
        return true;
      } catch {
        return false;
      }
    },
    {
      message: 'Enter a valid streaming URL (e.g. https://...)',
      path: ['streamUrl'],
    }
  );

type CreateEventFormValues = z.infer<typeof createEventFormSchema>;

const toSlug = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const formatEventDate = (iso?: string): string => {
  if (!iso) return 'Date not set yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

const toLocalDateTimeInput = (iso?: string): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

const statusBadgeStyles: Record<OrganizerEventItem['status'], string> = {
  draft: 'bg-slate-500/15 text-slate-300',
  published: 'bg-emerald-500/15 text-emerald-300',
  cancelled: 'bg-rose-500/15 text-rose-300',
  completed: 'bg-indigo-500/15 text-indigo-300',
};

export const OrganizerEventsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [expandedTicketsEventId, setExpandedTicketsEventId] = useState<string | null>(null);
  const [expandedSeatingEventId, setExpandedSeatingEventId] = useState<string | null>(null);
  const [cancellingEventId, setCancellingEventId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [deletingDraftEventId, setDeletingDraftEventId] = useState<string | null>(null);
  const [deleteDraftError, setDeleteDraftError] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const canFetch = isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const eventsQuery = useQuery({
    queryKey: ['organizer-events', user?.id],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<OrganizerEventItem[]>>('/organizer/events');
      if (!data.data) {
        throw new Error(data.message || 'Failed to load organizer events.');
      }
      return data.data;
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['event-categories'],
    enabled: showCreateForm,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CategoryItem[]>>('/categories');
      if (!data.data) {
        throw new Error(data.message || 'Failed to load event categories.');
      }
      return data.data;
    },
  });

  const {
    register,
    handleSubmit,
    getValues,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventFormSchema),
    defaultValues: {
      title: '',
      slug: '',
      summary: '',
      description: '',
      categoryId: '',
      startDate: '',
      endDate: '',
      isOnline: false,
      venueName: '',
      venueAddress: '',
      venueCity: '',
      venueCountry: '',
      streamUrl: '',
    },
  });

  const isOnline = watch('isOnline');

  const createMutation = useMutation({
    mutationFn: async (values: CreateEventFormValues) => {
      const venuePayload = {
        name: values.venueName,
        address: values.venueAddress || '',
        city: values.venueCity || '',
        country: values.venueCountry || '',
        isOnline: values.isOnline,
        ...(values.isOnline && values.streamUrl ? { streamUrl: values.streamUrl } : {}),
      };

      if (editingEventId) {
        const updatePayload = {
          title: values.title,
          summary: values.summary,
          description: values.description,
          categoryId: values.categoryId,
          startDate: new Date(values.startDate).toISOString(),
          endDate: new Date(values.endDate).toISOString(),
          venue: venuePayload,
        };
        const { data } = await apiClient.put<ApiResponse<OrganizerEventItem>>(
          `/events/${encodeURIComponent(editingEventId)}`,
          updatePayload
        );
        if (!data.data) {
          throw new Error(data.message || 'Event could not be updated.');
        }
        return data.data;
      }

      const payload = {
        title: values.title,
        slug: values.slug,
        summary: values.summary,
        description: values.description,
        categoryId: values.categoryId,
        startDate: new Date(values.startDate).toISOString(),
        endDate: new Date(values.endDate).toISOString(),
        venue: venuePayload,
        status: 'draft' as const,
      };
      const { data } = await apiClient.post<ApiResponse<OrganizerEventItem>>('/events', payload);
      if (!data.data) {
        throw new Error(data.message || 'Event could not be created.');
      }
      return data.data;
    },
    onSuccess: async (saved) => {
      setSuccessMessage(
        editingEventId
          ? `Event "${saved.title}" updated successfully.`
          : `Event "${saved.title}" created as a draft.`
      );
      setShowCreateForm(false);
      setEditingEventId(null);
      setEditingDraftId(null);
      setSlugEditedManually(false);
      reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
  });

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const values = getValues();
      if (!values.title.trim() || values.title.trim().length < 2) {
        throw new Error('Enter at least an event title (2+ characters) to save a draft.');
      }
      if (values.startDate && values.endDate) {
        if (new Date(values.endDate).getTime() <= new Date(values.startDate).getTime()) {
          throw new Error('End date and time must be after start date and time.');
        }
      }
      const payload = {
        title: values.title.trim(),
        ...(values.slug.trim() ? { slug: values.slug.trim() } : {}),
        ...(values.summary.trim() ? { summary: values.summary.trim() } : {}),
        ...(values.description.trim() ? { description: values.description.trim() } : {}),
        ...(values.categoryId ? { categoryId: values.categoryId } : {}),
        ...(values.startDate ? { startDate: new Date(values.startDate).toISOString() } : {}),
        ...(values.endDate ? { endDate: new Date(values.endDate).toISOString() } : {}),
        venue: {
          name: values.venueName.trim(),
          address: values.venueAddress?.trim() || '',
          city: values.venueCity?.trim() || '',
          country: values.venueCountry?.trim() || '',
          isOnline: values.isOnline,
          ...(values.isOnline && values.streamUrl?.trim()
            ? { streamUrl: values.streamUrl.trim() }
            : {}),
        },
      };
      const { data } = editingDraftId
        ? await apiClient.patch<ApiResponse<OrganizerEventItem>>(
            `/events/drafts/${encodeURIComponent(editingDraftId)}`,
            payload
          )
        : await apiClient.post<ApiResponse<OrganizerEventItem>>('/events/drafts', payload);
      if (!data.data) {
        throw new Error(data.message || 'Draft could not be saved.');
      }
      return data.data;
    },
    onSuccess: async (saved) => {
      setDraftError(null);
      setSuccessMessage(`Draft "${saved.title}" saved. You can resume editing anytime.`);
      setEditingDraftId(saved._id);
      setShowCreateForm(false);
      setSlugEditedManually(false);
      reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
    onError: (err: Error) => {
      setDraftError(err.message);
    },
  });

  const handleResumeDraft = (event: OrganizerEventItem): void => {
    setSuccessMessage(null);
    setDraftError(null);
    createMutation.reset();
    setEditingEventId(null);
    setEditingDraftId(event._id);
    setSlugEditedManually(true);
    reset({
      title: event.title ?? '',
      slug: event.slug ?? '',
      summary: event.summary ?? '',
      description: event.description ?? '',
      categoryId: event.categoryId ?? '',
      startDate: toLocalDateTimeInput(event.startDate),
      endDate: toLocalDateTimeInput(event.endDate),
      isOnline: Boolean(event.venue?.isOnline),
      venueName: event.venue?.name ?? '',
      venueAddress: event.venue?.address ?? '',
      venueCity: event.venue?.city ?? '',
      venueCountry: event.venue?.country ?? '',
      streamUrl: event.venue?.streamUrl ?? '',
    });
    setShowCreateForm(true);
  };

  const handleEditEvent = (event: OrganizerEventItem): void => {
    setSuccessMessage(null);
    setDraftError(null);
    createMutation.reset();
    setEditingDraftId(null);
    setEditingEventId(event._id);
    setSlugEditedManually(true);
    reset({
      title: event.title ?? '',
      slug: event.slug ?? '',
      summary: event.summary ?? '',
      description: event.description ?? '',
      categoryId: event.categoryId ?? '',
      startDate: toLocalDateTimeInput(event.startDate),
      endDate: toLocalDateTimeInput(event.endDate),
      isOnline: Boolean(event.venue?.isOnline),
      venueName: event.venue?.name ?? '',
      venueAddress: event.venue?.address ?? '',
      venueCity: event.venue?.city ?? '',
      venueCountry: event.venue?.country ?? '',
      streamUrl: event.venue?.streamUrl ?? '',
    });
    setShowCreateForm(true);
  };

  const publishMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { data } = await apiClient.post<ApiResponse<OrganizerEventItem>>(
        `/events/${encodeURIComponent(eventId)}/publish`
      );
      if (!data.data) {
        throw new Error(data.message || 'Unable to publish event.');
      }
      return { event: data.data, message: data.message };
    },
    onSuccess: async ({ event, message }) => {
      setPublishError(null);
      setSuccessMessage(message || `Updated "${event.title}".`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
    onError: (err: Error) => {
      setSuccessMessage(null);
      setPublishError(err.message);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async ({ eventId, reason }: { eventId: string; reason?: string }) => {
      const { data } = await apiClient.post<
        ApiResponse<{
          event: OrganizerEventItem;
          affectedBookings: number;
          refundsInitiated: number;
          notificationsSent: number;
        }>
      >(`/events/${encodeURIComponent(eventId)}/cancel`, reason ? { reason } : {});
      if (!data.data) {
        throw new Error(data.message || 'Unable to cancel event.');
      }
      return data.data;
    },
    onSuccess: async (result) => {
      setCancelError(null);
      setCancellingEventId(null);
      setCancelReason('');
      setSuccessMessage(
        `Cancelled "${result.event.title}". Bookings affected: ${result.affectedBookings}, refunds queued: ${result.refundsInitiated}, customers notified: ${result.notificationsSent}.`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
    onError: (err: Error) => {
      setSuccessMessage(null);
      setCancelError(err.message);
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { data } = await apiClient.post<
        ApiResponse<{ event: OrganizerEventItem; copiedTicketCategories: number }>
      >(`/events/${encodeURIComponent(eventId)}/duplicate`);
      if (!data.data) {
        throw new Error(data.message || 'Unable to duplicate event.');
      }
      return data.data;
    },
    onSuccess: async (result) => {
      setDuplicateError(null);
      setSuccessMessage(
        `Duplicated "${result.event.title}" as a draft (${result.copiedTicketCategories} ticket category settings copied).`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
    onError: (err: Error) => {
      setSuccessMessage(null);
      setDuplicateError(err.message);
    },
  });

  const deleteDraftMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { data } = await apiClient.delete<ApiResponse<{ deletedId: string }>>(
        `/events/${encodeURIComponent(eventId)}`
      );
      if (!data.data) {
        throw new Error(data.message || 'Unable to delete draft event.');
      }
      return data.data;
    },
    onSuccess: async (_result, eventId) => {
      setDeleteDraftError(null);
      setDeletingDraftEventId(null);
      const deletedEvent = eventsQuery.data?.find((e) => e._id === eventId);
      setSuccessMessage(`Draft "${deletedEvent?.title ?? 'event'}" deleted successfully.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
    onError: (err: Error) => {
      setSuccessMessage(null);
      setDeleteDraftError(err.message);
    },
  });

  const onSubmit = (values: CreateEventFormValues): void => {
    setSuccessMessage(null);
    setDraftError(null);
    createMutation.mutate(values);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Manage Events</h1>
          <p className="mt-1 text-sm text-slate-400">
            Create new events and review your organization&apos;s event catalog.
          </p>
        </div>
        {canFetch && (
          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setDraftError(null);
              setEditingDraftId(null);
              setEditingEventId(null);
              createMutation.reset();
              reset();
              setShowCreateForm((prev) => !prev);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C9A45C] to-[#9B7835] px-4 py-2.5 text-sm font-semibold text-[#101010] shadow-lg shadow-[#C9A45C]/20 hover:opacity-95"
          >
            {showCreateForm ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                Close Form
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Event
              </>
            )}
          </button>
        )}
      </div>

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {(cancelError || duplicateError || deleteDraftError) && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{deleteDraftError ?? duplicateError ?? cancelError}</span>
        </div>
      )}

      {publishError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{publishError}</span>
        </div>
      )}

      {showCreateForm && (
        <section className="glass-card rounded-2xl border border-slate-800 p-6">
          <h2 className="text-lg font-semibold text-white">
            {editingEventId
              ? 'Edit Event'
              : editingDraftId
                ? 'Resume Draft Event'
                : 'Create New Event'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {editingEventId
              ? 'Update permitted event fields. Changes are validated and logged for auditability.'
              : 'Save incomplete progress as a draft anytime, or complete all fields to create the event.'}
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-5" noValidate>
            {(createMutation.isError || draftError) && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{draftError ?? createMutation.error?.message}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="event-title" className="block text-xs font-medium text-slate-300">
                  Event Title *
                </label>
                <input
                  id="event-title"
                  type="text"
                  {...register('title', {
                    onChange: (e) => {
                      if (!slugEditedManually) {
                        setValue('slug', toSlug(e.target.value), { shouldValidate: true });
                      }
                    },
                  })}
                  placeholder="e.g. Sunburn Arena Night"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-rose-400">{errors.title.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="event-slug" className="block text-xs font-medium text-slate-300">
                  URL Slug *
                </label>
                <input
                  id="event-slug"
                  type="text"
                  disabled={Boolean(editingEventId)}
                  {...register('slug', {
                    onChange: () => setSlugEditedManually(true),
                  })}
                  placeholder="e.g. sunburn-arena-night"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                {errors.slug && (
                  <p className="mt-1 text-xs text-rose-400">{errors.slug.message}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="event-category" className="block text-xs font-medium text-slate-300">
                Category *
              </label>
              <select
                id="event-category"
                {...register('categoryId')}
                disabled={categoriesQuery.isPending}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none disabled:opacity-50"
              >
                <option value="">
                  {categoriesQuery.isPending ? 'Loading categories...' : 'Select a category'}
                </option>
                {(categoriesQuery.data ?? []).map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {categoriesQuery.isError && (
                <p className="mt-1 text-xs text-rose-400">
                  Unable to load categories: {categoriesQuery.error.message}
                </p>
              )}
              {errors.categoryId && (
                <p className="mt-1 text-xs text-rose-400">{errors.categoryId.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="event-summary" className="block text-xs font-medium text-slate-300">
                Short Summary *
              </label>
              <input
                id="event-summary"
                type="text"
                {...register('summary')}
                placeholder="One-line highlight shown on event cards"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              {errors.summary && (
                <p className="mt-1 text-xs text-rose-400">{errors.summary.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="event-description"
                className="block text-xs font-medium text-slate-300"
              >
                Description *
              </label>
              <textarea
                id="event-description"
                rows={4}
                {...register('description')}
                placeholder="Describe the event, lineup, highlights, and what attendees can expect..."
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-rose-400">{errors.description.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="event-start" className="block text-xs font-medium text-slate-300">
                  Start Date &amp; Time *
                </label>
                <input
                  id="event-start"
                  type="datetime-local"
                  {...register('startDate')}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
                {errors.startDate && (
                  <p className="mt-1 text-xs text-rose-400">{errors.startDate.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="event-end" className="block text-xs font-medium text-slate-300">
                  End Date &amp; Time *
                </label>
                <input
                  id="event-end"
                  type="datetime-local"
                  {...register('endDate')}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                />
                {errors.endDate && (
                  <p className="mt-1 text-xs text-rose-400">{errors.endDate.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">Venue Details</span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    {...register('isOnline')}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500"
                  />
                  Online event
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="venue-name" className="block text-xs font-medium text-slate-300">
                    {isOnline ? 'Platform Name *' : 'Venue Name *'}
                  </label>
                  <input
                    id="venue-name"
                    type="text"
                    {...register('venueName')}
                    placeholder={isOnline ? 'e.g. Zoom Live / YouTube' : 'e.g. Palace Grounds'}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                  {errors.venueName && (
                    <p className="mt-1 text-xs text-rose-400">{errors.venueName.message}</p>
                  )}
                </div>

                {isOnline ? (
                  <div>
                    <label
                      htmlFor="stream-url"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Stream URL (optional)
                    </label>
                    <input
                      id="stream-url"
                      type="url"
                      {...register('streamUrl')}
                      placeholder="https://stream.example.com/live"
                      className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    {errors.streamUrl && (
                      <p className="mt-1 text-xs text-rose-400">{errors.streamUrl.message}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="venue-address"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Street Address
                    </label>
                    <input
                      id="venue-address"
                      type="text"
                      {...register('venueAddress')}
                      placeholder="e.g. Jayamahal Main Rd"
                      className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {!isOnline && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="venue-city"
                      className="block text-xs font-medium text-slate-300"
                    >
                      City
                    </label>
                    <input
                      id="venue-city"
                      type="text"
                      {...register('venueCity')}
                      placeholder="e.g. Bengaluru"
                      className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="venue-country"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Country
                    </label>
                    <input
                      id="venue-country"
                      type="text"
                      {...register('venueCountry')}
                      placeholder="e.g. India"
                      className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setEditingDraftId(null);
                  setEditingEventId(null);
                }}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              >
                Cancel
              </button>
              {!editingEventId && (
                <button
                  type="button"
                  disabled={saveDraftMutation.isPending || createMutation.isPending}
                  onClick={() => {
                    setSuccessMessage(null);
                    setDraftError(null);
                    saveDraftMutation.mutate();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-4 py-2.5 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saveDraftMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  {editingDraftId ? 'Update Draft' : 'Save Draft'}
                </button>
              )}
              <button
                type="submit"
                disabled={createMutation.isPending || saveDraftMutation.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {createMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {createMutation.isPending
                  ? editingEventId
                    ? 'Saving...'
                    : 'Creating...'
                  : editingEventId
                    ? 'Save Changes'
                    : 'Create Draft Event'}
              </button>
            </div>
          </form>
        </section>
      )}

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to view and create events.
        </div>
      ) : eventsQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card rounded-2xl p-5 animate-pulse space-y-3">
              <div className="h-5 w-2/3 rounded bg-slate-800/60" />
              <div className="h-3 w-full rounded bg-slate-800/60" />
              <div className="h-3 w-1/2 rounded bg-slate-800/60" />
            </div>
          ))}
        </div>
      ) : eventsQuery.isError ? (
        <div className="glass-card rounded-2xl border border-rose-500/30 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-400" aria-hidden="true" />
          <p className="text-sm text-rose-300">{eventsQuery.error.message}</p>
          <button
            type="button"
            onClick={() => void eventsQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : eventsQuery.data.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events created yet"
          description="Create your first event to configure ticket tiers and start accepting bookings."
          action={
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Event
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {eventsQuery.data.map((event) => (
            <article
              key={event._id}
              className="glass-card rounded-2xl border border-slate-800 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{event.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">{event.summary}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusBadgeStyles[event.status]}`}
                  >
                    {event.status}
                  </span>
                  {event.status === 'draft' && (
                    <span className="text-[11px] capitalize text-slate-400">
                      Approval: {event.approvalStatus}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-300">
                <p className="flex items-center gap-2">
                  <CalendarDays className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                  {formatEventDate(event.startDate)}
                </p>
                {event.venue && (
                  <p className="flex items-center gap-2">
                    {event.venue.isOnline ? (
                      <Wifi className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                    )}
                    {event.venue.isOnline
                      ? `${event.venue.name} (Online)`
                      : [event.venue.name, event.venue.city, event.venue.country]
                          .filter(Boolean)
                          .join(', ')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {event.status === 'draft' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleResumeDraft(event)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Resume Draft
                    </button>
                    <button
                      type="button"
                      disabled={publishMutation.isPending && publishMutation.variables === event._id}
                      onClick={() => {
                        setPublishError(null);
                        setSuccessMessage(null);
                        publishMutation.mutate(event._id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {publishMutation.isPending && publishMutation.variables === event._id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {event.approvalStatus === 'pending' ? 'Resubmit / Publish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteDraftError(null);
                        setDeletingDraftEventId((prev) => (prev === event._id ? null : event._id));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete Draft
                    </button>
                  </>
                )}
                {event.status !== 'cancelled' && event.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleEditEvent(event)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-400"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit Event
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTicketsEventId((prev) => (prev === event._id ? null : event._id))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:border-indigo-400"
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  {expandedTicketsEventId === event._id
                    ? 'Hide Ticket Categories'
                    : 'Manage Ticket Categories'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSeatingEventId((prev) => (prev === event._id ? null : event._id))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:border-indigo-400"
                >
                  <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {expandedSeatingEventId === event._id ? 'Hide Seat Map' : 'Seat Map'}
                </button>
                <button
                  type="button"
                  disabled={duplicateMutation.isPending && duplicateMutation.variables === event._id}
                  onClick={() => {
                    setDuplicateError(null);
                    setSuccessMessage(null);
                    duplicateMutation.mutate(event._id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-400 disabled:opacity-50"
                >
                  {duplicateMutation.isPending && duplicateMutation.variables === event._id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Duplicate
                </button>
                {event.status !== 'cancelled' && event.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelError(null);
                      setCancelReason('');
                      setCancellingEventId((prev) => (prev === event._id ? null : event._id));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    Cancel Event
                  </button>
                )}
              </div>

              {cancellingEventId === event._id && (
                <div className="space-y-2.5 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-xs">
                  <p className="font-medium text-rose-200">
                    Cancel &ldquo;{event.title}&rdquo;? Active bookings will be cancelled, customers notified, and refunds queued.
                  </p>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Optional cancellation reason (min 5 chars)"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCancellingEventId(null)}
                      className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300 hover:text-white"
                    >
                      Keep Event
                    </button>
                    <button
                      type="button"
                      disabled={cancelMutation.isPending}
                      onClick={() => {
                        const trimmed = cancelReason.trim();
                        if (trimmed && trimmed.length < 5) {
                          setCancelError('Cancellation reason must be at least 5 characters.');
                          return;
                        }
                        cancelMutation.mutate({
                          eventId: event._id,
                          ...(trimmed ? { reason: trimmed } : {}),
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      {cancelMutation.isPending && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      Confirm Cancel
                    </button>
                  </div>
                </div>
              )}

              {deletingDraftEventId === event._id && (
                <div className="space-y-2.5 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-xs">
                  <p className="font-medium text-rose-200">
                    Delete draft &ldquo;{event.title}&rdquo;? This action is irreversible and will permanently remove the draft event and its ticket categories.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDeletingDraftEventId(null)}
                      className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300 hover:text-white"
                    >
                      Keep Draft
                    </button>
                    <button
                      type="button"
                      disabled={deleteDraftMutation.isPending}
                      onClick={() => deleteDraftMutation.mutate(event._id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      {deleteDraftMutation.isPending && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {expandedTicketsEventId === event._id && (
                <TicketCategoriesSection eventId={event._id} eventTitle={event.title} />
              )}
              {expandedSeatingEventId === event._id && (
                <SeatConfigurationSection eventId={event._id} eventTitle={event.title} />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};