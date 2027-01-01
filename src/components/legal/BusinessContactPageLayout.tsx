import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { CosmicBackground } from '../ui/CosmicBackground.tsx';
import {
  BUSINESS_POLICY_LINKS,
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../../lib/businessContact.ts';

interface BusinessContactPageLayoutProps {
  title: string;
  subtitle: string;
  eyebrow: string;
  lastUpdated?: string;
  children: React.ReactNode;
}

export function BusinessContactPageLayout({
  title,
  subtitle,
  eyebrow,
  lastUpdated,
  children,
}: BusinessContactPageLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050816] text-[#F8FAFC]">
      <CosmicBackground variant="workspace" />

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050816]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="font-display text-xl font-extrabold tracking-tight pratibha-chrome-text whitespace-nowrap shrink-0"
          >
            PRATIBHA
          </Link>

          <nav
            className="hidden items-center gap-5 text-xs font-medium text-slate-300 md:flex"
            aria-label="Policy and support navigation"
          >
            <Link
              to="/about"
              className="transition-colors hover:text-cyan-300 whitespace-nowrap"
            >
              About
            </Link>
            {BUSINESS_POLICY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="transition-colors hover:text-cyan-300 whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <Link
            to="/"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#080C1F]/90 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back Home</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="mb-8 border-b border-white/10 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">{eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            {subtitle}
          </p>
          {lastUpdated && (
            <p className="mt-3 font-mono-num text-[11px] text-slate-400">
              Last updated: {lastUpdated}
            </p>
          )}
        </div>

        <div className="space-y-6">{children}</div>
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-[#050816]/85 py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-start">
            <span className="font-semibold text-slate-200">PRATIBHA BY PALIWAL</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">{OFFICIAL_BUSINESS_NAME}</span>
            <a
              href={OFFICIAL_BUSINESS_MAILTO}
              className="inline-flex items-center gap-1.5 text-cyan-300 underline decoration-cyan-400/35 underline-offset-4 transition-colors hover:text-cyan-200"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{OFFICIAL_BUSINESS_EMAIL}</span>
            </a>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link to="/about" className="transition-colors hover:text-cyan-300">
              About
            </Link>
            {BUSINESS_POLICY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="transition-colors hover:text-cyan-300"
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
