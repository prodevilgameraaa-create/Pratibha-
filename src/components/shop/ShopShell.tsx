import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Mail, Menu, MessageSquare, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.tsx';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import {
  BUSINESS_POLICY_LINKS,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../../lib/businessContact.ts';
import { fetchShopUnreadCounts } from '../../services/marketplaceClient.ts';
import { CosmicBackground } from '../ui/CosmicBackground.tsx';

export function ShopShell({
  children,
  unreadCountOverride,
}: {
  children: React.ReactNode;
  unreadCountOverride?: number;
}) {
  const { user } = useAuth();
  const { state } = usePratibhaStore();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [fetchedUnreadCount, setFetchedUnreadCount] = useState(0);

  const hasLearningProfile = Boolean(state.user?.selectedSkillId);
  const learningHome = hasLearningProfile ? '/dashboard' : '/';
  const unreadCount = unreadCountOverride ?? fetchedUnreadCount;

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (unreadCountOverride !== undefined) return;
    if (!user) {
      setFetchedUnreadCount(0);
      return;
    }
    let active = true;
    fetchShopUnreadCounts()
      .then((counts) => {
        if (!active) return;
        setFetchedUnreadCount(counts.unreadMessages);
      })
      .catch(() => {
        if (active) setFetchedUnreadCount(0);
      });
    return () => {
      active = false;
    };
  }, [user, unreadCountOverride, location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
      active
        ? 'text-white underline decoration-cyan-400 underline-offset-8'
        : 'text-slate-300 hover:text-white'
    }`;

  return (
    <div className="dark relative min-h-screen overflow-x-clip bg-[#050816] text-[#F8FAFC]">
      <CosmicBackground variant="workspace" reducedMotion={state.preferences.reducedMotion} />

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-white/10 bg-[#050816]/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
          {/* Zone 1: Brand wordmark */}
          <Link
            to="/shop"
            className="font-display text-xl font-extrabold tracking-tight pratibha-chrome-text whitespace-nowrap shrink-0"
          >
            PRATIBHA
          </Link>

          {/* Zone 2: 5 concise single-line links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-6 md:flex"
          >
            <Link to={learningHome} className={navLinkClass(false)}>
              Learning
            </Link>
            <NavLink to="/shop" end className={({ isActive }) => navLinkClass(isActive)}>
              Shop
            </NavLink>
            <NavLink
              to="/shop/categories"
              className={({ isActive }) =>
                navLinkClass(isActive || location.pathname.startsWith('/shop/category/'))
              }
            >
              Categories
            </NavLink>
            <NavLink
              to="/shop/creators"
              className={({ isActive }) =>
                navLinkClass(isActive || location.pathname.startsWith('/shop/creator/'))
              }
            >
              Creators
            </NavLink>
            <NavLink
              to="/shop/seller"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              Sell
            </NavLink>
          </nav>

          {/* Zone 3: Single primary action + mobile drawer trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/shop/messages"
              aria-label="Messages and deliveries"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3.5 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              <MessageSquare className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Messages</span>
              <span className="font-mono-num">{unreadCount}</span>
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen((p) => !p)}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-slate-200 hover:bg-white/10 md:hidden"
            >
              {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <nav
            aria-label="Mobile Shop Navigation"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-white/10 bg-[#080C1F] shadow-2xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <Link
                to="/shop"
                onClick={() => setDrawerOpen(false)}
                className="font-display text-lg font-extrabold tracking-tight pratibha-chrome-text"
              >
                PRATIBHA
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1 p-4 text-sm font-medium">
              <Link
                to={learningHome}
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-slate-200 hover:bg-white/10"
              >
                Learning
              </Link>
              <Link
                to="/shop"
                className={`flex min-h-[44px] items-center rounded-xl px-3.5 ${
                  location.pathname === '/shop'
                    ? 'bg-violet-600/20 text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Shop Home
              </Link>
              <Link
                to="/shop/categories"
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-slate-200 hover:bg-white/10"
              >
                Browse Categories
              </Link>
              <Link
                to="/shop/creators"
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-slate-200 hover:bg-white/10"
              >
                Creators
              </Link>
              <Link
                to="/shop/seller"
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-slate-200 hover:bg-white/10"
              >
                Seller Dashboard
              </Link>
              <Link
                to="/shop/messages"
                className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-slate-200 hover:bg-white/10"
              >
                <span>Messages &amp; Deliveries</span>
                <span className="font-mono-num text-cyan-300">{unreadCount}</span>
              </Link>
              <Link
                to="/shop/account"
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-slate-200 hover:bg-white/10"
              >
                Saved Wishlist &amp; Enquiries
              </Link>
              <div className="my-3 border-t border-white/10" />
              <Link
                to="/account"
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-slate-300 hover:bg-white/10"
              >
                {user ? `Account · ${user.displayName || user.email}` : 'Sign In / Register'}
              </Link>
            </div>
          </nav>
        </div>
      )}

      <main className="relative z-10">{children}</main>

      <footer className="relative z-10 mt-20 border-t border-white/10 bg-[#050816]/90 py-10 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="shrink-0 space-y-1.5">
            <p className="font-display text-sm font-bold tracking-wide text-white whitespace-nowrap">
              PRATIBHA BY PALIWAL
              <span className="ml-2 font-sans text-xs font-medium text-cyan-300">
                Learn. Create. Sell.
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{OFFICIAL_BUSINESS_NAME}</span>
              <span aria-hidden="true">·</span>
              <a
                href={OFFICIAL_BUSINESS_MAILTO}
                className="inline-flex items-center gap-1 text-cyan-300 underline decoration-cyan-400/35 underline-offset-4 hover:text-cyan-200"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{OFFICIAL_BUSINESS_EMAIL}</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to={learningHome} className="hover:text-cyan-300 whitespace-nowrap">
              Learning
            </Link>
            <Link to="/shop" className="hover:text-cyan-300 whitespace-nowrap">
              Shop
            </Link>
            <Link to="/shop/categories" className="hover:text-cyan-300 whitespace-nowrap">
              Categories
            </Link>
            <Link to="/shop/creators" className="hover:text-cyan-300 whitespace-nowrap">
              Creators
            </Link>
            <Link to="/shop/messages" className="hover:text-cyan-300 whitespace-nowrap">
              Messages
            </Link>
            <Link to="/shop/account" className="hover:text-cyan-300 whitespace-nowrap">
              Saved
            </Link>
            <Link to="/shop/seller" className="hover:text-cyan-300 whitespace-nowrap">
              Become a Seller
            </Link>
            {BUSINESS_POLICY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="hover:text-cyan-300 whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
