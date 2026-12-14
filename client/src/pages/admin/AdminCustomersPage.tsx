import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '@/components/common/EmptyState';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

const PAGE_LIMIT = 10;

interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  registeredAt: string;
}

interface CustomersResponse {
  customers: AdminCustomer[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const formatRegistrationDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));

export const AdminCustomersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const customersQuery = useQuery({
    queryKey: ['admin', 'customers', page, PAGE_LIMIT],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CustomersResponse>>('/admin/users', {
        params: { page, limit: PAGE_LIMIT },
      });
      if (!data.data || !Array.isArray(data.data.customers) || !data.data.pagination) {
        throw new Error(data.message || 'Customer records were not returned.');
      }
      return data.data;
    },
  });

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-white">All Customers</h1>
        <p className="mt-1 text-sm text-slate-400">Customer accounts and their registration status.</p>
      </header>

      {customersQuery.isPending ? (
        <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400" role="status">
          Loading customers…
        </div>
      ) : customersQuery.isError ? (
        <EmptyState
          icon={Users}
          title="Unable to load customers"
          description={customersQuery.error.message || 'Please try again shortly.'}
          action={
            <button
              type="button"
              onClick={() => void customersQuery.refetch()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Try again
            </button>
          }
        />
      ) : customersQuery.data.pagination.total === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Customer accounts will appear here after they register."
        />
      ) : (
        <div className="glass-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/40 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-4 font-medium">Name</th>
                  <th scope="col" className="px-5 py-4 font-medium">Email</th>
                  <th scope="col" className="px-5 py-4 font-medium">Account status</th>
                  <th scope="col" className="px-5 py-4 font-medium">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {customersQuery.data.customers.map((customer) => (
                  <tr key={customer.id} className="text-slate-300 transition-colors hover:bg-slate-800/30">
                    <td className="px-5 py-4 font-medium text-white">{customer.name}</td>
                    <td className="px-5 py-4">{customer.email}</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${customer.isActive ? 'bg-emerald-500/10 text-emerald-300' : 'bg-slate-700/60 text-slate-300'}`}>
                        {customer.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-400">{formatRegistrationDate(customer.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="flex flex-col gap-3 border-t border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400">
              Showing {(page - 1) * PAGE_LIMIT + 1}–{Math.min(page * PAGE_LIMIT, customersQuery.data.pagination.total)} of {customersQuery.data.pagination.total} customers
            </p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                disabled={page <= 1 || customersQuery.isFetching}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <span className="px-2 text-xs text-slate-400">
                Page {customersQuery.data.pagination.page} of {customersQuery.data.pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((currentPage) => currentPage + 1)}
                disabled={page >= customersQuery.data.pagination.totalPages || customersQuery.isFetching}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </footer>
        </div>
      )}
    </section>
  );
};
