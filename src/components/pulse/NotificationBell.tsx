import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  CreditCard,
  FolderKanban,
  Megaphone,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { usePulse } from '../../hooks/usePulse.tsx';
import type { PulseCategory, PulseNotification } from '../../types/pratibha.ts';

type FilterTab = 'all' | 'unread' | PulseCategory;

const FILTER_OPTIONS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'reminder', label: 'Reminders' },
  { id: 'learning', label: 'Learning' },
  { id: 'achievement', label: 'Milestones' },
  { id: 'subscription', label: 'Billing' },
  { id: 'announcement', label: 'Updates' },
];

function formatRelativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getCategoryMeta(category: PulseCategory): {
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  tone: string;
} {
  switch (category) {
    case 'achievement':
      return {
        label: 'Milestone',
        Icon: Award,
        tone: 'text-amber-300 bg-amber-500/15 border-amber-400/25',
      };
    case 'subscription':
      return {
        label: 'Subscription',
        Icon: CreditCard,
        tone: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/25',
      };
    case 'project':
      return {
        label: 'Project',
        Icon: FolderKanban,
        tone: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/25',
      };
    case 'challenge':
      return {
        label: 'Challenge',
        Icon: Sparkles,
        tone: 'text-fuchsia-300 bg-fuchsia-500/15 border-fuchsia-400/25',
      };
    case 'announcement':
      return {
        label: 'Update',
        Icon: Megaphone,
        tone: 'text-violet-300 bg-violet-500/15 border-violet-400/25',
      };
    case 'reminder':
      return {
        label: 'Reminder',
        Icon: Bell,
        tone: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/25',
      };
    default:
      return {
        label: 'Learning',
        Icon: BookOpen,
        tone: 'text-violet-300 bg-violet-500/15 border-violet-400/25',
      };
  }
}

export function NotificationBell({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    refresh,
    markRead,
    markAllRead,
    markClicked,
    removeNotification,
  } = usePulse();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    refresh();
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, refresh]);

  const filtered = notifications.filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !n.readAt;
    if (filter === 'learning') return n.category === 'learning' || n.category === 'project' || n.category === 'challenge';
    return n.category === filter;
  });

  const handleOpenItem = async (item: PulseNotification) => {
    await markClicked(item.id);
    setOpen(false);
    if (item.targetUrl && item.targetUrl.startsWith('/') && !item.targetUrl.startsWith('//')) {
      navigate(item.targetUrl);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
        }
        aria-expanded={open}
        data-testid="pulse-bell-button"
        className={`relative flex items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-700 transition hover:border-violet-400/50 hover:text-violet-700 dark:border-white/12 dark:bg-[#0B1024] dark:text-slate-200 dark:hover:border-cyan-400/45 dark:hover:text-cyan-200 ${
          compact ? 'h-10 w-10' : 'h-10 w-10 sm:h-11 sm:w-11'
        }`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span
            data-testid="pulse-unread-badge"
            className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE] px-1 text-[10px] font-bold text-[#050816] shadow-lg"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Mobile backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] sm:hidden"
              onClick={() => setOpen(false)}
            />
            <motion.section
              role="dialog"
              aria-label="PRATIBHA PULSE Notification Centre"
              data-testid="pulse-notification-centre"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="fixed inset-x-3 top-16 z-50 flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/12 dark:bg-[#080C1F] sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.6rem)] sm:w-[440px] sm:max-h-[540px]"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/10">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    PRATIBHA PULSE
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-cyan-300 dark:hover:bg-white/5"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Mark all read</span>
                    </button>
                  )}
                  <Link
                    to="/settings#notifications"
                    onClick={() => setOpen(false)}
                    aria-label="Notification preferences"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close notifications"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 sm:hidden"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 py-2 dark:border-white/10">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilter(opt.id)}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      filter === opt.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Notification List */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-2.5">
                {loading && notifications.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Checking your updates...
                  </p>
                ) : filtered.length === 0 ? (
                  <div className="py-10 text-center">
                    <Bell className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
                    <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                      No notifications here yet.
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Updates are generated strictly from your real missions, projects, and billing events.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {filtered.map((item) => {
                      const meta = getCategoryMeta(item.category);
                      const Icon = meta.Icon;
                      const isUnread = !item.readAt;
                      return (
                        <li
                          key={item.id}
                          className={`group rounded-xl border p-3 transition ${
                            isUnread
                              ? 'border-violet-400/35 bg-violet-50/70 dark:border-cyan-400/30 dark:bg-white/[0.05]'
                              : 'border-slate-200/80 bg-white dark:border-white/8 dark:bg-[#0B1024]/70'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.tone}`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => handleOpenItem(item)}
                                className="w-full text-left"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                    {item.title}
                                  </span>
                                  {isUnread && (
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full bg-[#22D3EE]"
                                      aria-label="Unread"
                                    />
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                                  {item.body}
                                </p>
                              </button>
                              <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                                <span>
                                  {meta.label} · {formatRelativeTime(item.createdAt)}
                                </span>
                                <div className="flex items-center gap-1">
                                  {isUnread && (
                                    <button
                                      type="button"
                                      onClick={() => markRead(item.id)}
                                      title="Mark as read"
                                      aria-label="Mark as read"
                                      className="rounded-md p-1 text-slate-500 hover:bg-slate-200/70 hover:text-cyan-600 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-cyan-300"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removeNotification(item.id)}
                                    title="Delete notification"
                                    aria-label="Delete notification"
                                    className="rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
                <span>Quiet hours &amp; preferences respected</span>
                <Link
                  to="/settings#notifications"
                  onClick={() => setOpen(false)}
                  className="font-semibold text-violet-600 hover:underline dark:text-cyan-300"
                >
                  Preferences
                </Link>
              </div>
            </motion.section>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
