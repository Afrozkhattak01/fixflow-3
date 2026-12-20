import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { getErrorMessage, reportsApi } from '../api/client';
import { Column, DataTable } from '../components/DataTable';
import { ErrorAlert } from '../components/ErrorAlert';
import { LoadingState } from '../components/LoadingState';

interface TechnicianRow {
  technicianId: number;
  fullName: string;
  currentWorkload: number;
  workloadLimit: number;
  feedbackCount: number;
  averageRating: number | null;
}

export const TechniciansPage: React.FC = () => {
  const [rows, setRows] = useState<TechnicianRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [dash, ratings] = await Promise.all([
          reportsApi.dashboard(),
          reportsApi.technicians(),
        ]);
        if (!active) return;

        const ratingsMap = new Map(ratings.map((r) => [r.technicianId, r]));
        const workloadList = dash.role === 'DISPATCHER' ? dash.technicianWorkload : [];

        setRows(
          workloadList.map((w) => {
            const rating = ratingsMap.get(w.technicianId);
            return {
              technicianId: w.technicianId,
              fullName: w.fullName,
              currentWorkload: w.currentWorkload,
              workloadLimit: w.workloadLimit,
              feedbackCount: rating?.feedbackCount ?? 0,
              averageRating: rating?.averageRating ?? null,
            };
          }),
        );
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load technicians.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const columns: Column<TechnicianRow>[] = [
    {
      key: 'id',
      header: 'ID',
      className: 'w-16',
      render: (t) => <span className="font-mono text-xs text-muted">#{t.technicianId}</span>,
    },
    {
      key: 'name',
      header: 'Technician',
      render: (t) => <span className="font-medium text-burgundy">{t.fullName}</span>,
    },
    {
      key: 'workload',
      header: 'Active Workload',
      render: (t) => {
        const pct = Math.min(100, Math.round((t.currentWorkload / t.workloadLimit) * 100));
        return (
          <div className="flex items-center gap-3">
            <div className="h-2 w-28 overflow-hidden rounded-full bg-ivory">
              <div className="h-full rounded-full bg-rose" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs font-medium text-ink">
              {t.currentWorkload} / {t.workloadLimit}
            </span>
          </div>
        );
      },
    },
    {
      key: 'availability',
      header: 'Capacity',
      render: (t) =>
        t.currentWorkload >= t.workloadLimit ? (
          <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-800">
            At Capacity
          </span>
        ) : (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            Available ({t.workloadLimit - t.currentWorkload} slot
            {t.workloadLimit - t.currentWorkload === 1 ? '' : 's'})
          </span>
        ),
    },
    {
      key: 'rating',
      header: 'Average Rating',
      render: (t) =>
        t.averageRating !== null ? (
          <span className="inline-flex items-center gap-1 font-medium text-burgundy">
            <Star className="h-4 w-4 fill-rose text-rose" />
            {t.averageRating.toFixed(2)}
            <span className="text-xs font-normal text-muted">({t.feedbackCount})</span>
          </span>
        ) : (
          <span className="text-xs text-muted">No ratings yet</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-burgundy">Campus Technicians</h2>
        <p className="text-sm text-muted">
          Live workload and feedback ratings fetched from PostgreSQL reports.
        </p>
      </div>

      {error && <ErrorAlert message={error} />}

      {loading ? (
        <LoadingState label="Loading technicians..." />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(t) => t.technicianId}
          emptyMessage="No technicians found."
        />
      )}
    </div>
  );
};
