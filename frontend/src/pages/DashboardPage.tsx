import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderOpen,
  PlusCircle,
  Users,
  Wrench,
} from 'lucide-react';
import { categoriesApi, getErrorMessage, reportsApi, requestsApi } from '../api/client';
import { DataTable, Column } from '../components/DataTable';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';
import { StatCard } from '../components/StatCard';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  ALL_STATUSES,
  Category,
  DashboardData,
  MaintenanceRequest,
} from '../types';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [recent, setRecent] = useState<MaintenanceRequest[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dash, list, cats] = await Promise.all([
          reportsApi.dashboard(),
          requestsApi.list({ page: 1, limit: 5 }),
          categoriesApi.list(),
        ]);
        if (!active) return;
        setDashboard(dash);
        setRecent(list.items);
        setCategories(cats);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load dashboard data.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingState label="Loading dashboard..." />;
  if (error) return <ErrorAlert message={error} />;
  if (!dashboard || !user) return null;

  const catName = (id: number) => categories.find((c) => c.id === id)?.name ?? `#${id}`;

  const columns: Column<MaintenanceRequest>[] = [
    {
      key: 'title',
      header: 'Request',
      render: (r) => (
        <div>
          <p className="font-medium text-burgundy">{r.title}</p>
          <p className="text-xs text-muted">
            {catName(r.categoryId)} &middot; {r.building}, Room {r.room}
          </p>
        </div>
      ),
    },
    { key: 'priority', header: 'Priority', render: (r) => <PriorityBadge priority={r.priority} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'updatedAt',
      header: 'Updated',
      render: (r) => (
        <span className="text-xs text-muted">{new Date(r.updatedAt).toLocaleDateString()}</span>
      ),
    },
  ];

  const activeRequestCount =
    dashboard.byStatus.OPEN +
    dashboard.byStatus.ASSIGNED +
    dashboard.byStatus.IN_PROGRESS +
    dashboard.byStatus.RESOLVED;

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="card flex flex-col justify-between gap-4 border-l-4 border-l-burgundy bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-burgundy">
            Welcome back, {user.fullName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {user.role === 'REQUESTER' &&
              'Track your campus maintenance requests or submit a new issue.'}
            {user.role === 'TECHNICIAN' &&
              'Review your assigned jobs, start work, and submit resolution notes.'}
            {user.role === 'DISPATCHER' &&
              'Monitor campus maintenance activity, manage categories, and dispatch technicians.'}
          </p>
        </div>
        {user.role === 'REQUESTER' && (
          <Link to="/requests/new" className="btn-primary shrink-0">
            <PlusCircle className="h-4 w-4" />
            New Request
          </Link>
        )}
        {user.role === 'DISPATCHER' && (
          <Link to="/reports" className="btn-primary shrink-0">
            View Reports
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* Role-specific KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboard.role === 'REQUESTER' && (
          <>
            <StatCard label="Total Requests" value={dashboard.total} icon={ClipboardList} accent="burgundy" />
            <StatCard
              label="Active Requests"
              value={`${activeRequestCount} / 5`}
              sublabel="Max 5 active allowed"
              icon={Clock}
              accent="rose"
            />
            <StatCard label="Resolved" value={dashboard.byStatus.RESOLVED} sublabel="Awaiting confirmation" icon={CheckCircle2} accent="champagne" />
            <StatCard label="Closed" value={dashboard.byStatus.CLOSED} icon={FolderOpen} accent="wine" />
          </>
        )}

        {dashboard.role === 'TECHNICIAN' && (
          <>
            <StatCard label="Total Assigned" value={dashboard.total} icon={ClipboardList} accent="burgundy" />
            <StatCard
              label="Current Workload"
              value={`${dashboard.currentWorkload} / ${dashboard.workloadLimit}`}
              sublabel="Assigned & In Progress"
              icon={Wrench}
              accent="rose"
            />
            <StatCard label="In Progress" value={dashboard.byStatus.IN_PROGRESS} icon={Clock} accent="champagne" />
            <StatCard label="Resolved" value={dashboard.byStatus.RESOLVED} icon={CheckCircle2} accent="wine" />
          </>
        )}

        {dashboard.role === 'DISPATCHER' && (
          <>
            <StatCard label="Total Requests" value={dashboard.total} icon={ClipboardList} accent="burgundy" />
            <StatCard label="Open (Unassigned)" value={dashboard.byStatus.OPEN} icon={Clock} accent="rose" />
            <StatCard label="In Progress" value={dashboard.byStatus.IN_PROGRESS} icon={Wrench} accent="champagne" />
            <StatCard
              label="Technicians"
              value={dashboard.technicianWorkload.length}
              sublabel={`${dashboard.byCategory.filter((c) => c.active).length} active categories`}
              icon={Users}
              accent="wine"
            />
          </>
        )}
      </div>

      {/* Status Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className={`card p-6 ${dashboard.role === 'DISPATCHER' ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
            Requests by Status
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ALL_STATUSES.map((s) => (
              <div key={s} className="rounded-lg border border-borderWarm bg-ivory/60 p-3 text-center">
                <p className="text-2xl font-semibold text-burgundy">{dashboard.byStatus[s]}</p>
                <div className="mt-1.5 flex justify-center">
                  <StatusBadge status={s} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {dashboard.role === 'DISPATCHER' && (
          <div className="card p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
              Technician Workload
            </h3>
            <div className="mt-4 space-y-3">
              {dashboard.technicianWorkload.map((t) => {
                const pct = Math.min(100, Math.round((t.currentWorkload / t.workloadLimit) * 100));
                return (
                  <div key={t.technicianId}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium text-ink">{t.fullName}</span>
                      <span className="text-xs text-muted">
                        {t.currentWorkload} / {t.workloadLimit}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-ivory">
                      <div
                        className="h-full rounded-full bg-rose transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Recent Requests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-burgundy">Recent Requests</h3>
          <Link to="/requests" className="text-sm font-medium text-wine hover:text-burgundy hover:underline">
            View all
          </Link>
        </div>
        <DataTable
          columns={columns}
          rows={recent}
          rowKey={(r) => r.id}
          emptyMessage="No maintenance requests found."
          onRowClick={(r) => navigate(`/requests/${r.id}`)}
        />
      </div>
    </div>
  );
};
