import React, { useEffect, useState } from 'react';
import { Calendar, Mail, Shield, Tag, User as UserIcon } from 'lucide-react';
import { categoriesApi, reportsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Category, DashboardData } from '../types';

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  useEffect(() => {
    categoriesApi.list().then(setCategories).catch(() => {});
    reportsApi.dashboard().then(setDashboard).catch(() => {});
  }, []);

  if (!user) return null;

  const supportedCategories = user.categoryIds
    .map((id) => categories.find((c) => c.id === id)?.name ?? `Category #${id}`);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="card p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4 border-b border-borderWarm pb-6 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-burgundy text-champagne">
            <UserIcon className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-burgundy">{user.fullName}</h2>
            <p className="text-sm text-muted">{user.email}</p>
            <span className="mt-2 inline-flex items-center rounded-full border border-champagne bg-champagne/25 px-3 py-0.5 text-xs font-semibold text-burgundy">
              {user.role}
            </span>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-4 w-4 text-rose" />
            <div>
              <dt className="text-xs text-muted">Account ID</dt>
              <dd className="mt-0.5 font-medium text-ink">#{user.id}</dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 text-rose" />
            <div>
              <dt className="text-xs text-muted">Email</dt>
              <dd className="mt-0.5 font-medium text-ink">{user.email}</dd>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-4 w-4 text-rose" />
            <div>
              <dt className="text-xs text-muted">Member Since</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {new Date(user.createdAt).toLocaleDateString()}
              </dd>
            </div>
          </div>

          {user.role === 'TECHNICIAN' && (
            <div className="flex items-start gap-3">
              <Tag className="mt-0.5 h-4 w-4 text-rose" />
              <div>
                <dt className="text-xs text-muted">Supported Categories</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {supportedCategories.length > 0 ? (
                    supportedCategories.map((name) => (
                      <span
                        key={name}
                        className="rounded-full border border-borderWarm bg-ivory px-2.5 py-0.5 text-xs font-medium text-ink"
                      >
                        {name}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-muted">None assigned</span>
                  )}
                </dd>
              </div>
            </div>
          )}
        </dl>

        {dashboard && (
          <div className="mt-6 rounded-lg border border-borderWarm bg-ivory/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Account Summary
            </p>
            <div className="mt-2 flex flex-wrap gap-6 text-sm text-ink">
              <span>
                Total requests visible: <strong className="text-burgundy">{dashboard.total}</strong>
              </span>
              {dashboard.role === 'TECHNICIAN' && (
                <span>
                  Current workload:{' '}
                  <strong className="text-burgundy">
                    {dashboard.currentWorkload} / {dashboard.workloadLimit}
                  </strong>
                </span>
              )}
              <span>
                Closed: <strong className="text-burgundy">{dashboard.byStatus.CLOSED}</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
