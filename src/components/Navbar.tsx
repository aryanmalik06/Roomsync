import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute } from '../types/roomsync.ts';

interface NavbarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  unreadCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeRoute,
  onNavigate,
  unreadCount = 0,
}) => {
  const { user, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const navItems: { label: string; route: AppRoute }[] = [
    { label: 'Discover', route: 'discover' },
    { label: 'Flats', route: 'flats' },
    { label: unreadCount > 0 ? `Matches (${unreadCount})` : 'Matches', route: 'matches' },
    ...(user
      ? [
          { label: 'Lifestyle', route: 'questionnaire' as AppRoute },
          { label: 'Dashboard', route: 'dashboard' as AppRoute },
        ]
      : [{ label: 'How It Works', route: 'landing' as AppRoute }]),
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="font-display text-xl font-bold tracking-tight text-[#0F1E36] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
        >
          RoomSync
        </button>

        {/* Zone 2: 4-5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  if (item.label === 'How It Works' && activeRoute === 'landing') {
                    document
                      .getElementById('how-it-works')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    handleNav(item.route);
                  }
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#0D9488] text-[#0F1E36] font-semibold'
                    : 'border-transparent hover:text-[#0F1E36] hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F1E36] hover:bg-[#172B4D] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profile?.fullName ? profile.fullName.split(' ')[0] : 'My Account'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('auth')}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0F1E36] hover:bg-[#172B4D] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2.5 rounded-xl text-slate-700 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNav(item.route)}
              className={`w-full text-left px-3 py-3 rounded-xl text-sm font-medium min-h-[44px] flex items-center ${
                activeRoute === item.route
                  ? 'bg-slate-100 text-[#0F1E36] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => handleNav(user ? 'dashboard' : 'auth')}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#0F1E36] min-h-[44px]"
            >
              {user ? 'Open Dashboard' : 'Sign In / Create Account'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
