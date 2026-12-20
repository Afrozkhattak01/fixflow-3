import React from 'react';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  title: string;
  onMenuClick: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ title, onMenuClick }) => {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-borderWarm bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-ink hover:bg-ivory lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-semibold text-burgundy sm:text-xl">{title}</h1>
      </div>

      {user && (
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-ink leading-tight">{user.fullName}</p>
            <p className="text-xs text-muted">{user.email}</p>
          </div>
          <span className="inline-flex items-center rounded-full border border-champagne bg-champagne/25 px-3 py-1 text-xs font-semibold text-burgundy">
            {user.role}
          </span>
        </div>
      )}
    </header>
  );
};
