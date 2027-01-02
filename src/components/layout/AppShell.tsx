import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Award, Cloud, Lock, Mail, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { usePulse } from '../../hooks/usePulse.tsx';
import { useSubscription } from '../../hooks/useSubscription.tsx';
import { SKILLS } from '../../data/skills.ts';
import {
  BUSINESS_POLICY_LINKS,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../../lib/businessContact.ts';
import { NotificationBell } from '../pulse/NotificationBell.tsx';
import { CosmicBackground } from '../ui/CosmicBackground.tsx';
import { Pratibha3DIcon, type Pratibha3DIconName } from '../ui/Pratibha3DIcon.tsx';

interface NavItem {
  label: string;
  to: string;
  icon3D: Pratibha3DIconName;
  group?: 'core' | 'earning' | 'finance';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/dashboard', icon3D: 'dashboard', group: 'core' },
  { label: 'Skill DNA', to: '/onboarding', icon3D: 'skills', group: 'core' },
  { label: 'Active Skill Path', to: '/skill-library', icon3D: 'skills', group: 'core' },
  { label: 'Missions', to: '/missions', icon3D: 'missions', group: 'core' },
  { label: 'Skill Constellation', to: '/constellation', icon3D: 'constellation', group: 'core' },
  { label: 'Prooffolio', to: '/prooffolio', icon3D: 'portfolio', group: 'core' },
  { label: 'Earning Hub', to: '/earning-hub', icon3D: 'hub', group: 'earning' },
  { label: 'Earning Roadmap', to: '/earning-roadmap', icon3D: 'opportunities', group: 'earning' },
  { label: 'Freelancing Academy', to: '/earning-hub?tab=academy', icon3D: 'academy', group: 'earning' },
  { label: 'Opportunities', to: '/earning-hub?tab=opportunities', icon3D: 'opportunities', group: 'earning' },
  { label: 'Project CRM', to: '/earning-hub?tab=projects', icon3D: 'crm', group: 'earning' },
  { label: 'Earnings', to: '/earnings', icon3D: 'earnings', group: 'earning' },
  { label: 'PRATIBHA LIVE', to: '/earning-hub?tab=live', icon3D: 'live', group: 'earning' },
  { label: 'Business Opportunities', to: '/business-opportunities', icon3D: 'opportunities', group: 'finance' },
  { label: 'Investment Academy', to: '/investment-academy', icon3D: 'academy', group: 'finance' },
  { label: 'Investment Mentor AI', to: '/investment-mentor', icon3D: 'mentor', group: 'finance' },
  { label: 'PRATIBHA PRO', to: '/pro', icon3D: 'pro', group: 'core' },
  { label: 'Pro Studio', to: '/pro-workspace', icon3D: 'mentor', group: 'core' },
  { label: 'Web Editor', to: '/web-editor', icon3D: 'builder', group: 'core' },
  { label: '15-Day Web Masterclass', to: '/masterclass', icon3D: 'builder', group: 'core' },
  { label: 'AI Software Masterclass', to: '/software-masterclass', icon3D: 'mentor', group: 'core' },
  { label: 'My Subscription', to: '/subscription', icon3D: 'pro', group: 'core' },
  { label: 'Account & Sync', to: '/account', icon3D: 'account', group: 'core' },
  { label: 'Shop Marketplace', to: '/shop', icon3D: 'hub', group: 'core' },
  { label: 'School & Testing', to: '/school-pilot', icon3D: 'school', group: 'core' },
  { label: 'Settings', to: '/settings', icon3D: 'settings', group: 'core' },
];

export function AppShell({
  title,
  subtitle,
  headerActions,
  children,
}: {
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const { state } = usePratibhaStore();
  const { subscription } = useSubscription();
  const { user, syncStatus } = useAuth();
  const { pingActivity } = usePulse();
  const location = useLocation();
  const activeSkill = state.user?.selectedSkillId ? SKILLS[state.user.selectedSkillId] : null;
  const unlockedCount = state.achievements.filter((a) => a.unlockedAt !== null).length;
  const hasVerifiedPro =
    user?.role === 'owner' ||
    (subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live');

  const navItems = React.useMemo(
    () =>
      user?.role === 'owner'
        ? [
            ...NAV_ITEMS,
            { label: 'Owner Dashboard', to: '/owner', icon3D: 'pro' as Pratibha3DIconName, group: 'core' as const },
          ]
        : NAV_ITEMS,
    [user?.role],
  );

  // Close mobile/tablet drawer on route change and record meaningful activity
  useEffect(() => {
    setDrawerOpen(false);
    if (
      /^\/(dashboard|missions|skill-library|prooffolio|earning-hub|earning-roadmap|masterclass|software-masterclass|pro-workspace|investment-academy|business-opportunities)/.test(
        location.pathname,
      )
    ) {
      pingActivity();
    }
  }, [location.pathname, location.search, pingActivity]);

  // Lock background scrolling and allow Escape close while mobile/tablet drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const currentFull = `${location.pathname}${location.search}`;
  const currentNav =
    navItems.find((item) => item.to === currentFull) ??
    navItems.find(
      (item) =>
        item.to === location.pathname ||
        (item.to === '/missions' && location.pathname.startsWith('/missions')) ||
        (item.to === '/skill-library' && location.pathname.startsWith('/skill-library')),
    );

  const isNavItemActive = (item: NavItem, routerIsActive: boolean) => {
    const isMissionsMatch = item.to === '/missions' && location.pathname.startsWith('/missions');
    const isExactQueryItem = item.to.includes('?');
    const isHubActive = isExactQueryItem
      ? currentFull === item.to
      : item.to === '/earning-hub'
        ? location.pathname === '/earning-hub' && !location.search.includes('tab=')
        : false;
    return isExactQueryItem
      ? isHubActive
      : item.to === '/earning-hub'
        ? isHubActive
        : routerIsActive || isMissionsMatch;
  };

  const renderNavLinks = (opts: { compact?: boolean; onItemClick?: () => void }) =>
    navItems.map((item, idx) => {
      const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
      const showHubHeader = item.group === 'earning' && prevGroup !== 'earning';
      const showFinanceHeader = item.group === 'finance' && prevGroup !== 'finance';
      const showPlatformHeader =
        item.group === 'core' && (prevGroup === 'earning' || prevGroup === 'finance');
      const isLockedProStudio =
        (item.to === '/pro-workspace' || item.to === '/software-masterclass') && !hasVerifiedPro;

      return (
        <React.Fragment key={item.to}>
          {!opts.compact && showHubHeader && (
            <p className="px-2.5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
              PRATIBHA EARNING HUB
            </p>
          )}
          {!opts.compact && showFinanceHeader && (
            <p className="px-2.5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
              BUSINESS &amp; FINANCE
            </p>
          )}
          {!opts.compact && showPlatformHeader && (
            <p className="px-2.5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              PRO &amp; ACCOUNT
            </p>
          )}
          {opts.compact && (showHubHeader || showFinanceHeader || showPlatformHeader) && (
            <div className="my-2 border-t border-slate-200/70 dark:border-white/10" />
          )}
          <NavLink
            to={item.to}
            onClick={opts.onItemClick}
            title={opts.compact ? item.label : undefined}
            aria-label={opts.compact ? item.label : undefined}
            className={({ isActive }) => {
              const active = isNavItemActive(item, isActive);
              return `group flex min-h-[42px] items-center rounded-xl transition-all ${
                opts.compact ? 'justify-center px-1.5 py-2' : 'gap-3 px-2.5 py-2 text-sm font-medium'
              } ${
                active
                  ? 'bg-gradient-to-r from-violet-600/18 to-cyan-500/12 text-violet-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] dark:text-white'
                  : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
              }`;
            }}
          >
            {({ isActive }) => {
              const active = isNavItemActive(item, isActive);
              return (
                <>
                  <Pratibha3DIcon
                    name={item.icon3D}
                    size="sm"
                    active={active}
                    className="shrink-0 group-hover:scale-105"
                  />
                  {!opts.compact && (
                    <>
                      <span className="truncate">{item.label}</span>
                      {isLockedProStudio && (
                        <Lock
                          className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-400"
                          aria-label="Locked"
                        />
                      )}
                    </>
                  )}
                </>
              );
            }}
          </NavLink>
        </React.Fragment>
      );
    });

  return (
    <div className="relative flex min-h-screen w-full overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#050816] dark:text-[#F8FAFC]">
      <CosmicBackground variant="workspace" reducedMotion={state.preferences.reducedMotion} />

      {/* Desktop & Tablet Sidebar (true flex column — main content starts immediately after it) */}
      <aside
        data-testid="app-sidebar"
        className={`sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-md transition-[width] duration-200 dark:border-white/10 dark:bg-[#070B1E]/95 md:flex ${
          desktopCollapsed ? 'md:w-[76px]' : 'md:w-[76px] lg:w-64'
        }`}
      >
        {/* Sidebar Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200/80 dark:border-white/10 ${
            desktopCollapsed ? 'justify-center px-2' : 'justify-center px-2 lg:justify-between lg:px-5'
          }`}
        >
          <Link
            to="/"
            className={`font-display text-lg font-extrabold tracking-tight text-slate-900 dark:bg-gradient-to-r dark:from-white dark:via-cyan-200 dark:to-violet-300 dark:bg-clip-text dark:text-transparent whitespace-nowrap ${
              desktopCollapsed ? 'hidden' : 'hidden lg:inline'
            }`}
          >
            PRATIBHA
          </Link>

          {/* On tablet (md..lg), open full labeled slide-in drawer */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Expand navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* On desktop (lg+), toggle compact rail vs full 256px sidebar */}
          <button
            type="button"
            onClick={() => setDesktopCollapsed((prev) => !prev)}
            aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!desktopCollapsed}
            title={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white lg:flex"
          >
            {desktopCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Independently scrollable sidebar links */}
        <nav
          className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-2.5 py-4"
          aria-label="Workspace Navigation"
        >
          {/* Tablet compact rail shows icons only */}
          <div className={desktopCollapsed ? 'space-y-1' : 'space-y-1 lg:hidden'}>
            {renderNavLinks({ compact: true })}
          </div>
          {/* Desktop full sidebar shows labels */}
          {!desktopCollapsed && (
            <div className="hidden space-y-1 lg:block">{renderNavLinks({ compact: false })}</div>
          )}
        </nav>

        {/* Sidebar Footer (hidden in compact rail mode to keep rail crisp) */}
        <div
          className={`shrink-0 border-t border-slate-200/80 p-3 dark:border-white/10 ${
            desktopCollapsed ? 'hidden' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-white/12 dark:bg-[#0B1024]">
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {activeSkill ? activeSkill.shortTitle : 'No skill selected'}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
              <span className="flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="font-mono-num">{unlockedCount}</span> / {state.achievements.length} badges
              </span>
              <span className="font-semibold text-cyan-600 dark:text-cyan-300">
                {hasVerifiedPro ? 'PRO' : 'Free'}
              </span>
            </div>
            <Link
              to="/account"
              className="mt-2 flex items-center gap-1.5 border-t border-slate-200/80 pt-2 text-[11px] text-slate-500 hover:text-cyan-400 dark:border-white/10 dark:text-slate-400"
            >
              <Cloud className="h-3 w-3 shrink-0 text-cyan-400" />
              <span className="truncate">
                {user
                  ? `${user.displayName || user.email} · ${syncStatus}`
                  : 'Local mode · Sign in to sync'}
              </span>
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Slide-in Drawer (backdrop z-[60], panel z-[70]) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
            data-testid="drawer-backdrop"
          />
          <nav
            aria-label="Mobile Navigation"
            data-testid="mobile-drawer"
            className="relative z-[70] flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#080C1F]"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-white/10">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="font-display text-lg font-extrabold text-slate-900 dark:text-white"
              >
                PRATIBHA
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
              {renderNavLinks({ compact: false, onItemClick: () => setDrawerOpen(false) })}
            </div>
            <div className="shrink-0 border-t border-slate-200 p-3 dark:border-white/10">
              <Link
                to="/account"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-white/10 dark:bg-[#0B1024] dark:text-slate-300"
              >
                <Cloud className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="truncate">
                  {user
                    ? `${user.displayName || user.email} · ${syncStatus}`
                    : 'Local mode · Sign in to sync'}
                </span>
              </Link>
            </div>
          </nav>
        </div>
      )}

      {/* Main Content Column — flex-1 min-w-0 starts cleanly AFTER sidebar; NO z-10 stacking context trap */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Header (<768px) */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md dark:border-white/10 dark:bg-[#080C1F]/95 md:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={drawerOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
          >
            {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <span className="min-w-0 flex-1 truncate text-center text-xs font-semibold text-slate-700 dark:text-slate-200">
            {title}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/shop"
              className="inline-flex min-h-[34px] items-center rounded-lg border border-cyan-400/35 px-2.5 text-xs font-semibold text-cyan-600 hover:bg-cyan-500/10 dark:text-cyan-300 whitespace-nowrap"
            >
              Shop
            </Link>
            <NotificationBell compact />
          </div>
        </header>

        <div className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6 flex min-w-0 flex-wrap items-start justify-between gap-3 sm:items-center sm:gap-4 border-b border-slate-200/80 pb-5 dark:border-white/10">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
              {currentNav && (
                <Pratibha3DIcon name={currentNav.icon3D} size="lg" active className="shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl break-words">
                  {title}
                </h1>
                {subtitle && (
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400 break-words">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
              <div className="hidden md:block">
                <NotificationBell />
              </div>
            </div>
          </div>

          <main className="min-w-0 w-full">{children}</main>

          <footer className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200/80 pt-5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {OFFICIAL_BUSINESS_NAME}
              </span>
              <span aria-hidden="true">·</span>
              <a
                href={OFFICIAL_BUSINESS_MAILTO}
                className="inline-flex items-center gap-1.5 text-cyan-600 underline decoration-cyan-500/35 underline-offset-4 transition-colors hover:text-cyan-500 dark:text-cyan-300 dark:hover:text-cyan-200"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{OFFICIAL_BUSINESS_EMAIL}</span>
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {BUSINESS_POLICY_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="transition-colors hover:text-cyan-600 dark:hover:text-cyan-300 whitespace-nowrap"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
