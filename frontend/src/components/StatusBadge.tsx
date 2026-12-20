import React from 'react';
import { Priority, RequestStatus } from '../types';

const STATUS_STYLES: Record<RequestStatus, string> = {
  OPEN: 'bg-champagne/30 text-burgundy border-champagne',
  ASSIGNED: 'bg-rose/15 text-wine border-rose/30',
  IN_PROGRESS: 'bg-amber-50 text-amber-900 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CLOSED: 'bg-burgundy/10 text-burgundy border-burgundy/20',
  CANCELLED: 'bg-stone-100 text-muted border-borderWarm',
};

const STATUS_LABELS: Record<RequestStatus, string> = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

const PRIORITY_STYLES: Record<Priority, string> = {
  HIGH: 'bg-red-50 text-red-800 border-red-200',
  MEDIUM: 'bg-champagne/25 text-wine border-champagne',
  LOW: 'bg-stone-100 text-ink/80 border-borderWarm',
};

export const StatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
  >
    {STATUS_LABELS[status]}
  </span>
);

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${PRIORITY_STYLES[priority]}`}
  >
    {priority}
  </span>
);

export const ActiveBadge: React.FC<{ active: boolean }> = ({ active }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
      active
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-borderWarm bg-stone-100 text-muted'
    }`}
  >
    {active ? 'Active' : 'Inactive'}
  </span>
);
