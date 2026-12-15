import React, { useEffect, useState } from 'react';
import { AlertCircle, Users } from 'lucide-react';
import { apiClient } from '@/services/api';

interface RegistrationItem {
  id: string;
  attendeeName: string;
  eventTitle: string;
  registeredAt: string;
  status: string;
}

export const RecentRegistrationsCard: React.FC = () => {
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRegistrations = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<{
          recentRegistrations?: RegistrationItem[];
          data?: RegistrationItem[];
        }>('/organizer/bookings');
        const list = response.data.recentRegistrations ?? response.data.data ?? [];
        setRegistrations(Array.isArray(list) ? list.slice(0, 5) : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load recent registrations');
      } finally {
        setIsLoading(false);
      }
    };

    fetchRegistrations();
  }, []);

  return (
    <div className="editorial-card rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#5E5A52]">
            Recent Registrations
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1A1A1A]">Latest Attendees</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF6EE] text-[#1B3B2B] border border-[#E5DEC9]">
          <Users className="h-5 w-5" />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2 animate-pulse">
          <div className="h-4 w-3/4 rounded bg-[#E5DEC9]/60" />
          <div className="h-4 w-1/2 rounded bg-[#E5DEC9]/60" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 text-xs text-rose-600">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : registrations.length === 0 ? (
        <p className="text-xs text-[#5E5A52]">No recent registrations yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {registrations.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 border-b border-[#E5DEC9]/60 pb-2 last:border-0 last:pb-0 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#1A1A1A]">{item.attendeeName}</p>
                <p className="truncate text-[#5E5A52]">{item.eventTitle}</p>
              </div>
              <span className="shrink-0 rounded-full bg-[#1B3B2B]/10 px-2 py-0.5 font-medium capitalize text-[#1B3B2B]">
                {item.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
