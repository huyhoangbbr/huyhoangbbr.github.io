import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export type AppView = 'downloads' | 'forum' | 'publish' | 'saved';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'downloads', label: 'Downloads' },
  { id: 'forum', label: 'Forum' },
  { id: 'publish', label: 'Publish' },
  { id: 'saved', label: 'Saved' },
];

export function Navbar({ activeView, onNavigate }: NavbarProps) {
  const { user, authReady, signInWithGoogle, signOutUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8FAFB]/95 backdrop-blur-sm border-b border-[#E2E8EE]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleNav('downloads')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294] rounded-md"
        >
          <img
            src="/assets/aistudio/image_3e44916f.png"
            alt="huything.com logo"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain rounded-full bg-white border border-[#E2E8EE]"
          />
          <span className="font-display text-lg font-bold tracking-tight text-[#132028] whitespace-nowrap shrink-0">
            huything.com
          </span>
        </button>

        {/* Zone 2: 4 single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294] ${
                  isActive
                    ? 'text-[#132028]'
                    : 'text-[#526370] hover:text-[#132028]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#2A9294]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <div className="w-24 h-9 rounded-lg bg-[#E9EFF4]" aria-hidden="true" />
          ) : user ? (
            <button
              type="button"
              onClick={signOutUser}
              className="px-4 py-2 text-sm font-medium text-[#132028] bg-white border border-[#D4DFE7] hover:bg-[#F1F5F8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294]"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-4 py-2 text-sm font-medium text-white bg-[#2A9294] hover:bg-[#22797B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9294]"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#132028] hover:bg-[#EDF2F6] rounded-lg cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E2E8EE] bg-white px-4 py-3 flex items-center gap-2 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#2A9294]/10 text-[#1F7072]'
                    : 'text-[#526370] hover:text-[#132028] hover:bg-[#F1F5F8]'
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
