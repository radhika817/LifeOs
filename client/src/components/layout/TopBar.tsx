import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CheckCheck,
  Clock,
  Menu,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import type { ApiNotification, NotificationType } from '../../types/api';
import { IconButton } from '../ui';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

const typeIconMap: Record<NotificationType, typeof Bell> = {
  briefing: Sparkles,
  reminder: Clock,
  carry_over: CalendarClock,
  weekly_review: BarChart3,
  system: Bell,
};

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const initials = (user?.name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  // Poll unread count every 30s and refetch on window focus
  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => apiFetch<{ count: number }>('/api/notifications/unread-count'),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    enabled: Boolean(user),
  });

  const { data: latestData } = useQuery({
    queryKey: ['notifications-dropdown'],
    queryFn: () =>
      apiFetch<{ notifications: ApiNotification[] }>('/api/notifications?limit=10'),
    enabled: dropdownOpen && Boolean(user),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-dropdown'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-dropdown'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
    },
  });

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dropdownOpen]);

  const unreadCount = unreadData?.count ?? 0;
  const latest = latestData?.notifications ?? [];

  function handleClickNotification(n: ApiNotification) {
    if (!n.read_at) {
      markReadMutation.mutate(n.id);
    }
    setDropdownOpen(false);
    if (n.link) {
      navigate(n.link);
    }
  }

  return (
    <header className="theme-transition sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border-subtle bg-canvas/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <IconButton
          label="Open navigation menu"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </IconButton>

        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            placeholder="Search tasks, notes, goals..."
            aria-label="Search"
            className="h-9 w-full rounded-xl border border-border-subtle bg-surface pl-9 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Notification Bell + Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <IconButton
            label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
            onClick={() => setDropdownOpen((o) => !o)}
            className="relative"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-coral px-1 text-[10px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </IconButton>

          {dropdownOpen && (
            <div
              role="region"
              aria-label="Recent notifications"
              className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card sm:w-96"
            >
              <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
                <span className="font-display text-sm font-semibold text-ink">
                  Notifications
                </span>
                <div className="flex items-center gap-3">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllMutation.mutate()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:opacity-80"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                  <Link
                    to="/notifications"
                    onClick={() => setDropdownOpen(false)}
                    className="text-xs font-medium text-ink-muted hover:text-ink"
                  >
                    View all
                  </Link>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-border-subtle">
                {latest.length === 0 ? (
                  <p className="py-8 text-center text-xs text-ink-muted">
                    You&apos;re all caught up!
                  </p>
                ) : (
                  latest.map((n) => {
                    const Icon = typeIconMap[n.type] ?? Bell;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleClickNotification(n)}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-hovertint ${
                          !n.read_at ? 'bg-accent-blue/[0.06]' : ''
                        }`}
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-accent-teal">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-ink">
                              {n.title}
                            </p>
                            <span className="shrink-0 text-[10px] text-ink-muted">
                              {formatRelativeTime(n.created_at)}
                            </span>
                          </div>
                          {n.body && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-ink-muted">
                              {n.body}
                            </p>
                          )}
                        </div>
                        {!n.read_at && (
                          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent-blue" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          title="User profile and settings"
          aria-label={`User profile ${initials}`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-accent-coral text-xs font-semibold text-white ring-2 ring-border-subtle transition-transform hover:scale-105"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
