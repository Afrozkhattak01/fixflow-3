import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-14 text-muted">
    <Loader2 className="h-7 w-7 animate-spin text-rose" />
    <p className="mt-3 text-sm">{label}</p>
  </div>
);
