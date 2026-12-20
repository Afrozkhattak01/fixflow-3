import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

interface AlertProps {
  message: string;
  variant?: 'error' | 'success' | 'info';
  onDismiss?: () => void;
}

const STYLES = {
  error: {
    wrap: 'border-red-200 bg-red-50 text-red-900',
    icon: AlertCircle,
  },
  success: {
    wrap: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
  },
  info: {
    wrap: 'border-champagne bg-champagne/20 text-burgundy',
    icon: Info,
  },
};

export const ErrorAlert: React.FC<AlertProps> = ({ message, variant = 'error', onDismiss }) => {
  const { wrap, icon: Icon } = STYLES[variant];
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${wrap}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="flex-1">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 opacity-70 hover:opacity-100"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
