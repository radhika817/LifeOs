import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Sparkles, X } from 'lucide-react';
import { NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';
import { IconButton, ThemeSwitcher } from '../ui';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.name ?? 'User';
  const displayPlan = user?.plan ?? 'Premium Plan';
  const initials = getInitials(displayName);

  function handleLogout() {
    logout();
    onNavigate?.();
    navigate('/login', { replace: true });
  }

  return (
    <div className="theme-transition flex h-full flex-col justify-between bg-surface px-4 py-5">
      <div>
        {/* Brand Logo */}
        <div className="mb-8 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-blue to-accent-purple shadow-glow">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-ink">
                LifeOS
              </span>
              <span className="block text-[11px] font-medium text-ink-muted">
                Personal AI OS
              </span>
            </div>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-ink-muted hover:bg-hovertint hover:text-ink lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-gradient-to-r from-accent-blue/15 to-accent-purple/10 text-ink border border-accent-blue/30 shadow-sm'
                      : 'text-ink-muted border border-transparent hover:bg-hovertint hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isActive
                          ? 'text-accent-blue'
                          : 'text-ink-muted group-hover:text-ink'
                      }`}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Theme Switcher + User Profile Block */}
      <div className="mt-6 space-y-3 border-t border-border-subtle pt-4">
        <ThemeSwitcher />

        <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-accent-coral text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {displayName}
              </p>
              <p className="truncate text-xs text-accent-teal">{displayPlan}</p>
            </div>
          </div>

          <IconButton
            label="Log out"
            onClick={handleLogout}
            className="h-8 w-8 shrink-0 border-0 bg-transparent text-ink-muted hover:bg-hovertint hover:text-accent-coral"
          >
            <LogOut className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  return (
    <>
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border-subtle">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r border-border-subtle">
            <SidebarContent onNavigate={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
}
