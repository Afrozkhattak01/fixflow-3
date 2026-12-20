import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

function getPageTitle(pathname: string): string {
  if (pathname === '/dashboard') return 'Dashboard';
  if (pathname === '/requests/new') return 'Create Request';
  if (pathname.startsWith('/requests/')) return 'Request Details';
  if (pathname === '/requests') return 'Maintenance Requests';
  if (pathname === '/categories') return 'Categories';
  if (pathname === '/technicians') return 'Technicians';
  if (pathname === '/reports') return 'Reports & Analytics';
  if (pathname === '/profile') return 'My Profile';
  return 'FixFlow';
}

export const Layout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen bg-ivory">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar title={getPageTitle(pathname)} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
