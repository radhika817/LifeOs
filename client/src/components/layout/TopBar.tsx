import { Bell, Menu, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { IconButton } from '../ui';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { user } = useAuth();
  const initials = (user?.name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-canvas/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <IconButton
          label="Open navigation menu"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </IconButton>

        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search tasks, notes, goals..."
            aria-label="Search"
            className="h-9 w-full rounded-xl border border-white/[0.08] bg-surface pl-9 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <IconButton label="Notifications" className="relative">
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent-coral" />
        </IconButton>

        <button
          type="button"
          aria-label="User profile"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-accent-coral text-xs font-semibold text-white ring-2 ring-white/[0.08] transition-transform hover:scale-105"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
