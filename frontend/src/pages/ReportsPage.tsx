import React, { useEffect, useState } from 'react';
import { BarChart3, ClipboardList, Star, Users } from 'lucide-react';
import { getErrorMessage, reportsApi } from '../api/client';
import { Column, DataTable } from '../components/DataTable';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';
import { StatCard } from '../components/StatCard';
import { ActiveBadge, StatusBadge } from '../components/StatusBadge';
import { ALL_STATUSES, DispatcherDashboard, TechnicianRating } from '../types';

export const ReportsPage: React.FC = () => {
  const [dashboard, setDashboard] = useState<DispatcherDashboard | null>(null);
  const [ratings, setRatings] = useState<TechnicianRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dash, techRatings] = await Promise.all([
          reportsApi.dashboard(),
          reportsApi.technicians(),
        ]);
        if (!active) return;
        if (dash.role === 'DISPATCHER') setDashboard(dash);
        setRatings(techRatings);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load reports.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingState label="Generating reports..." />;
  if (error) return <ErrorAlert message={error} />;
  if (!dashboard) return null;

  const totalFeedback = ratings.reduce((sum, r) => sum + r.feedbackCount, 0);
  const ratedTechs = ratings.filter((r) => r.averageRating !== null);
  const overallAvg =
    ratedTechs.length > 0
      ? (ratedTechs.reduce((s, r) => s + (r.averageRating ?? 0), 0) / ratedTechs.length).toFixed(2)
      : '—';

  const maxCategoryCount = Math.max(1, ...dashboard.byCategory.map((c) => c.count));

  const ratingColumns: Column<TechnicianRating>[] = [
    {
      key: 'id',
      header: 'ID',
      className: 'w-16',
      render: (r) => <span className="font-mono text-xs text-muted">#{r.technicianId}</span>,
    },
    {
      key: 'fullName',
      header: 'Technician',
      render: (r) => <span className="font-medium text-burgundy">{r.fullName}</span>,
    },
    {
      key: 'feedbackCount',
      header: 'Feedback Count',
      render: (r) => <span>{r.feedbackCount}</span>,
    },
    {
      key: 'averageRating',
      header: 'Average Rating',
      render: (r) =>
        r.averageRating !== null ? (
          <span className="inline-flex items-center gap-1 font-semibold text-burgundy">
            <Star className="h-4 w-4 fill-rose text-rose" />
            {r.averageRating.toFixed(2)} / 5
          </span>
        ) : (
          <span className="text-xs text-muted">No feedback yet</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-burgundy">Reports &amp; Statistics</h2>
        <p className="text-sm text-muted">
          Real-time maintenance analytics aggregated directly from PostgreSQL.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Requests" value={dashboard.total} icon={ClipboardList} accent="burgundy" />
        <StatCard label="Categories Tracked" value={dashboard.byCategory.length} icon={BarChart3} accent="champagne" />
        <StatCard label="Technicians" value={ratings.length} icon={Users} accent="wine" />
        <StatCard
          label="Avg Tech Rating"
          value={overallAvg}
          sublabel={`${totalFeedback} total review${totalFeedback === 1 ? '' : 's'}`}
          icon={Star}
          accent="rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status Distribution */}
        <div className="card p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
            Status Distribution
          </h3>
          <div className="mt-4 space-y-3.5">
            {ALL_STATUSES.map((status) => {
              const count = dashboard.byStatus[status];
              const pct = dashboard.total > 0 ? Math.round((count / dashboard.total) * 100) : 0;
              return (
                <div key={status}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <StatusBadge status={status} />
                    <span className="text-xs font-medium text-ink">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-ivory">
                    <div
                      className="h-full rounded-full bg-wine transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="card p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">
            Requests by Category
          </h3>
          <div className="mt-4 space-y-3.5">
            {dashboard.byCategory.map((c) => {
              const pct = Math.round((c.count / maxCategoryCount) * 100);
              return (
                <div key={c.categoryId}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">{c.name}</span>
                      <ActiveBadge active={c.active} />
                    </div>
                    <span className="text-xs font-semibold text-burgundy">{c.count}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-ivory">
                    <div
                      className="h-full rounded-full bg-champagne transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Technician Ratings Table */}
      <div className="space-y-3">
        <h3 className="text-base font-semibold text-burgundy">Technician Feedback Ratings</h3>
        <DataTable
          columns={ratingColumns}
          rows={ratings}
          rowKey={(r) => r.technicianId}
          emptyMessage="No technician rating data available."
        />
      </div>
    </div>
  );
};
