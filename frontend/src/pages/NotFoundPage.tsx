import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 text-center">
    <p className="text-6xl font-bold text-champagne">404</p>
    <h1 className="mt-2 text-2xl font-semibold text-burgundy">Page Not Found</h1>
    <p className="mt-2 max-w-md text-sm text-muted">
      The page you are looking for does not exist or may have been moved.
    </p>
    <Link to="/dashboard" className="btn-primary mt-6">
      <ArrowLeft className="h-4 w-4" />
      Back to Dashboard
    </Link>
  </div>
);
