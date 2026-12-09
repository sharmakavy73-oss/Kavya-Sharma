import { useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import type { Organization } from '../types.ts';

export type AppPage = 'donations' | 'donate' | 'pickups' | 'verification';

interface TopNavProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  activeOrg: Organization | null;
  profileOpen: boolean;
  onToggleProfile: () => void;
  signedIn: boolean;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string }> = [
  { id: 'donations', label: 'Available Donations' },
  { id: 'donate', label: 'Donate & AI Check' },
  { id: 'pickups', label: 'My Pickups' },
  { id: 'verification', label: 'Verification & Report' },
];

export function TopNav({
  activePage,
  onNavigate,
  activeOrg,
  profileOpen,
  onToggleProfile,
  signedIn,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigate('donations');
            setMobileMenuOpen(false);
          }}
          className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-md"
        >
          Food Donation Connect
        </button>

        {/* Zone 2: 4 single-line text navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                  isActive
                    ? 'border-emerald-700 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (User Profile sliding dropdown trigger) + Mobile nav toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleProfile}
            aria-expanded={profileOpen}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 min-h-[40px]"
          >
            <span className="max-w-[140px] sm:max-w-[190px] truncate">
              {signedIn ? activeOrg?.name || 'User Profile' : 'Sign In with Google'}
            </span>
            {signedIn && (
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  profileOpen ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
