import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: 'burgundy' | 'wine' | 'rose' | 'champagne';
}

const ACCENT_MAP = {
  burgundy: 'bg-burgundy/10 text-burgundy',
  wine: 'bg-wine/10 text-wine',
  rose: 'bg-rose/15 text-rose',
  champagne: 'bg-champagne/30 text-wine',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'rose',
}) => (
  <div className="card flex items-start justify-between p-5">
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-burgundy">{value}</p>
      {sublabel && <p className="mt-1 text-xs text-muted">{sublabel}</p>}
    </div>
    <div className={`rounded-lg p-2.5 ${ACCENT_MAP[accent]}`}>
      <Icon className="h-5 w-5" />
    </div>
  </div>
);
