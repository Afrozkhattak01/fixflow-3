import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, PlusCircle, Search } from 'lucide-react';
import { categoriesApi, getErrorMessage, requestsApi } from '../api/client';
import { Column, DataTable } from '../components/DataTable';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  Category,
  MaintenanceRequest,
  Pagination,
  Priority,
  RequestStatus,
} from '../types';

export const RequestsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<MaintenanceRequest[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 0,
  });
  const [categories, setCategories] = useState<Category[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<RequestStatus | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    categoriesApi
      .list()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await requestsApi.list({
          search: search || undefined,
          status: status || undefined,
          priority: priority || undefined,
          categoryId: categoryId || undefined,
          page,
          limit: 10,
        });
        if (!active) return;
        setItems(res.items);
        setPagination(res.pagination);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load maintenance requests.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [search, status, priority, categoryId, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatus('');
    setPriority('');
    setCategoryId('');
    setPage(1);
  };

  const catName = (id: number) => categories.find((c) => c.id === id)?.name ?? `#${id}`;

  const columns: Column<MaintenanceRequest>[] = [
    {
      key: 'id',
      header: 'ID',
      className: 'w-16',
      render: (r) => <span className="font-mono text-xs text-muted">#{r.id}</span>,
    },
    {
      key: 'title',
      header: 'Title & Location',
      render: (r) => (
        <div>
          <p className="font-medium text-burgundy">{r.title}</p>
          <p className="text-xs text-muted">
            {r.building}, Room {r.room}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (r) => <span className="text-sm text-ink">{catName(r.categoryId)}</span>,
    },
    { key: 'priority', header: 'Priority', render: (r) => <PriorityBadge priority={r.priority} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'tech',
      header: 'Assigned Tech',
      render: (r) =>
        r.assignedTechnicianId ? (
          <span className="text-xs font-medium text-wine">Tech #{r.assignedTechnicianId}</span>
        ) : (
          <span className="text-xs text-muted">Unassigned</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (r) => (
        <span className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString()}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-burgundy">
            {user?.role === 'REQUESTER' && 'My Requests'}
            {user?.role === 'TECHNICIAN' && 'Assigned Requests'}
            {user?.role === 'DISPATCHER' && 'All Maintenance Requests'}
          </h2>
          <p className="text-sm text-muted">
            {pagination.totalItems} total record{pagination.totalItems === 1 ? '' : 's'}
          </p>
        </div>
        {user?.role === 'REQUESTER' && (
          <Link to="/requests/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Create Request
          </Link>
        )}
      </div>

      {/* Filters bar */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <form onSubmit={handleSearchSubmit} className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              className="input-field pl-9"
              placeholder="Search by title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </form>

          <div className="md:col-span-2">
            <select
              className="input-field"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as RequestStatus | '');
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              className="input-field"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as Priority | '');
                setPage(1);
              }}
            >
              <option value="">All Priorities</option>
              {ALL_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              className="input-field"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value ? Number(e.target.value) : '');
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 md:col-span-2">
            <button type="button" onClick={handleSearchSubmit} className="btn-primary flex-1">
              Apply
            </button>
            <button type="button" onClick={resetFilters} className="btn-secondary">
              Clear
            </button>
          </div>
        </div>
      </div>

      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingState label="Loading requests..." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={items}
            rowKey={(r) => r.id}
            emptyMessage="No requests match your current filters."
            onRowClick={(r) => navigate(`/requests/${r.id}`)}
          />

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
