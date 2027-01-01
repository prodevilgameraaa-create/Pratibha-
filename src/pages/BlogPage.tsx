import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Clock, Search } from 'lucide-react';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';
import { fetchPublishedBlogArticles, type SeoArticleRecord } from '../services/seoClient.ts';
import { OFFICIAL_BUSINESS_EMAIL, OFFICIAL_BUSINESS_MAILTO, OFFICIAL_BUSINESS_NAME } from '../lib/businessContact.ts';

function formatPublishedDate(iso?: string | null): string {
  if (!iso) return 'Recent';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return 'Recent';
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const FALLBACK_ARTICLES: SeoArticleRecord[] = SEEDED_BLOG_ARTICLES.map((a) => ({
  ...a,
  relatedSkillIds: a.relatedSkillIds ?? [],
  createdAt: a.publishedAt ?? new Date().toISOString(),
  updatedAt: a.updatedAt ?? a.publishedAt ?? new Date().toISOString(),
}));

export default function BlogPage() {
  const [articles, setArticles] = useState<SeoArticleRecord[]>(FALLBACK_ARTICLES);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    let active = true;
    fetchPublishedBlogArticles()
      .then((rows) => {
        if (active && rows.length > 0) setArticles(rows);
      })
      .catch(() => {
        // Keep bundled fallback guides visible if API is temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(articles.map((a) => a.category));
    return ['All', ...Array.from(set)];
  }, [articles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (selectedCategory !== 'All' && a.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [articles, query, selectedCategory]);

  return (
    <div className="min-h-screen bg-[#050816] text-[#F8FAFC]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#050816]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="font-display text-xl font-extrabold tracking-tight pratibha-chrome-text whitespace-nowrap"
            >
              PRATIBHA
            </Link>
            <nav className="hidden items-center gap-5 text-sm text-slate-300 md:flex" aria-label="Blog navigation">
              <Link to="/skill-library" className="hover:text-white whitespace-nowrap">
                Skill Library
              </Link>
              <Link to="/earning-roadmap" className="hover:text-white whitespace-nowrap">
                Earning Roadmaps
              </Link>
              <Link to="/masterclass" className="hover:text-white whitespace-nowrap">
                Masterclass
              </Link>
              <Link to="/pro" className="hover:text-cyan-300 whitespace-nowrap">
                PRATIBHA PRO
              </Link>
            </nav>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 whitespace-nowrap"
          >
            <span>Start Free</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>

        <section className="mt-5 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
            <BookOpen className="h-4 w-4" />
            <span>Educational Guides</span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            PRATIBHA BY PALIWAL Learning Blog
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
            Practical, beginner-friendly guides on learning digital skills, using AI feedback
            responsibly, building proof-backed portfolios, and navigating safe project paths in India.
          </p>
        </section>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-[#0B1120] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search articles</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides..."
              className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0B1120] pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
          </label>
        </div>

        <section className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article) => (
            <article
              key={article.id}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0B1120]/90 p-6 transition-colors hover:border-cyan-400/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-wide text-cyan-300">
                    {article.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Clock className="h-3 w-3" />
                    {article.readingTimeMinutes || 4} min read
                  </span>
                </div>
                <h2 className="mt-3 font-display text-lg font-bold leading-snug text-white">
                  <Link to={`/blog/${article.slug}`} className="hover:text-cyan-200">
                    {article.title}
                  </Link>
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  {article.excerpt}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
                <span className="text-slate-400">{formatPublishedDate(article.publishedAt)}</span>
                <Link
                  to={`/blog/${article.slug}`}
                  className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  <span>Read Guide</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>

        {filtered.length === 0 && (
          <div className="mt-10 rounded-xl border border-white/10 bg-[#0B1120] p-8 text-center text-sm text-slate-400">
            No guides match your search. Try clearing the filter or explore the{' '}
            <Link to="/skill-library" className="text-cyan-300 underline">
              Skill Library
            </Link>
            .
          </div>
        )}

        <section className="mt-14 rounded-2xl border border-white/10 bg-[#0B1120]/80 p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-white">
            Explore Practical Skill Paths
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Move from reading to building. Browse all 90 structured beginner skill paths, earning
            roadmaps, and guided masterclasses.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
            <Link
              to="/skill-library"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-cyan-200 hover:bg-cyan-500/20"
            >
              <span>Browse 90 Skill Paths</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/earning-roadmap"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-slate-200 hover:border-white/30"
            >
              <span>Beginner Earning Roadmaps</span>
            </Link>
            <Link
              to="/masterclass"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-slate-200 hover:border-white/30"
            >
              <span>15-Day Masterclass</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#050816]/90 py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <span>
            <strong className="font-semibold text-slate-200">PRATIBHA BY PALIWAL</strong> ·{' '}
            {OFFICIAL_BUSINESS_NAME} ·{' '}
            <a href={OFFICIAL_BUSINESS_MAILTO} className="text-cyan-300 hover:text-cyan-200 underline">
              {OFFICIAL_BUSINESS_EMAIL}
            </a>
          </span>
          <div className="flex flex-wrap gap-4">
            <Link to="/about" className="hover:text-white">About</Link>
            <Link to="/contact" className="hover:text-white">Contact</Link>
            <Link to="/privacy" className="hover:text-white">Privacy</Link>
            <Link to="/terms" className="hover:text-white">Terms</Link>
            <Link to="/refund" className="hover:text-white">Refund Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
