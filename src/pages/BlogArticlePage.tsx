import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Clock, Compass } from 'lucide-react';
import { applySeoToDocument } from '../components/seo/RouteSeoManager.tsx';
import { SEEDED_BLOG_ARTICLES } from '../data/blogArticles.ts';
import { BUILTIN_SKILL_LIBRARY } from '../data/skillLibrary/index.ts';
import { resolveSeoMetaForPath } from '../lib/seoConfig.ts';
import {
  OFFICIAL_BUSINESS_EMAIL,
  OFFICIAL_BUSINESS_MAILTO,
  OFFICIAL_BUSINESS_NAME,
} from '../lib/businessContact.ts';
import {
  fetchPublishedBlogArticleBySlug,
  fetchPublishedBlogArticles,
  type SeoArticleRecord,
} from '../services/seoClient.ts';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={keyIdx++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      const linkMatch = /^\[([^\]]+)\]\((\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        parts.push(
          <Link
            key={keyIdx++}
            to={linkMatch[2]}
            className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-200"
          >
            {linkMatch[1]}
          </Link>,
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function SafeMarkdownBody({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => markdown.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean), [markdown]);

  return (
    <div className="space-y-5 text-sm leading-relaxed text-slate-300 sm:text-base">
      {blocks.map((block, idx) => {
        if (block.startsWith('## ')) {
          return (
            <h2 key={idx} className="pt-4 font-display text-2xl font-bold text-white">
              {block.slice(3)}
            </h2>
          );
        }
        if (block.startsWith('### ')) {
          return (
            <h3 key={idx} className="pt-2 font-display text-xl font-semibold text-white">
              {block.slice(4)}
            </h3>
          );
        }
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul key={idx} className="list-disc space-y-2 pl-6 text-slate-300">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineMarkdown(line.slice(2))}</li>
              ))}
            </ul>
          );
        }
        if (lines.every((l) => /^\d+\.\s+/.test(l))) {
          return (
            <ol key={idx} className="list-decimal space-y-2 pl-6 text-slate-300">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(lines.join(' '))}</p>;
      })}
    </div>
  );
}

export default function BlogArticlePage() {
  const { slug = '' } = useParams();
  const fallback = useMemo(() => {
    const match = SEEDED_BLOG_ARTICLES.find((a) => a.slug === slug);
    if (!match) return null;
    return {
      ...match,
      relatedSkillIds: match.relatedSkillIds ?? [],
      createdAt: match.publishedAt ?? new Date().toISOString(),
      updatedAt: match.updatedAt ?? match.publishedAt ?? new Date().toISOString(),
    } as SeoArticleRecord;
  }, [slug]);

  const [article, setArticle] = useState<SeoArticleRecord | null>(fallback);
  const [notFound, setNotFound] = useState(false);
  const [moreArticles, setMoreArticles] = useState<SeoArticleRecord[]>([]);

  useEffect(() => {
    let active = true;
    setNotFound(false);
    fetchPublishedBlogArticleBySlug(slug)
      .then((row) => {
        if (!active) return;
        setArticle(row);
        const meta = resolveSeoMetaForPath(`/blog/${row.slug}`, [row]);
        applySeoToDocument(meta, row);
      })
      .catch(() => {
        if (!active) return;
        if (fallback) {
          setArticle(fallback);
          const meta = resolveSeoMetaForPath(`/blog/${fallback.slug}`, [fallback]);
          applySeoToDocument(meta, fallback);
        } else {
          setArticle(null);
          setNotFound(true);
        }
      });

    fetchPublishedBlogArticles()
      .then((rows) => {
        if (!active) return;
        setMoreArticles(rows.filter((r) => r.slug !== slug).slice(0, 3));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [slug, fallback]);

  const relatedSkills = useMemo(() => {
    if (!article?.relatedSkillIds?.length) return [];
    return article.relatedSkillIds
      .map((id) => BUILTIN_SKILL_LIBRARY.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [article]);

  return (
    <div className="min-h-screen bg-[#050816] text-[#F8FAFC]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#050816]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" className="font-display text-xl font-extrabold pratibha-chrome-text whitespace-nowrap">
            PRATIBHA
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium">
            <Link to="/blog" className="text-slate-300 hover:text-white">
              All Guides
            </Link>
            <Link to="/skill-library" className="hidden text-slate-300 hover:text-white sm:inline">
              Skill Library
            </Link>
            <Link
              to="/onboarding"
              className="rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3.5 py-2 font-semibold text-white hover:brightness-110"
            >
              Start Free
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
        <nav className="flex flex-wrap items-center gap-2 text-xs text-slate-400" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-cyan-300">Home</Link>
          <span>/</span>
          <Link to="/blog" className="hover:text-cyan-300">Blog</Link>
          {article && (
            <>
              <span>/</span>
              <span className="text-slate-200 truncate max-w-[260px]">{article.title}</span>
            </>
          )}
        </nav>

        {notFound ? (
          <section className="mt-10 rounded-2xl border border-white/10 bg-[#0B1120] p-10 text-center">
            <h1 className="font-display text-2xl font-bold text-white">Article not found</h1>
            <p className="mt-2 text-sm text-slate-400">
              This guide may have been moved or unpublished.
            </p>
            <Link
              to="/blog"
              className="mt-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Blog</span>
            </Link>
          </section>
        ) : article ? (
          <article className="mt-6">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold uppercase tracking-wider text-cyan-300">
                {article.category}
              </span>
              <span className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                {article.readingTimeMinutes || 4} min read
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">By {article.authorName || 'PRATIBHA Team'}</span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
              {article.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300">{article.excerpt}</p>

            <div className="mt-8 border-t border-white/10 pt-8">
              <SafeMarkdownBody markdown={article.bodyMarkdown} />
            </div>

            {relatedSkills.length > 0 && (
              <section className="mt-12 rounded-2xl border border-cyan-400/25 bg-[#0B1120] p-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <Compass className="h-4 w-4" />
                  <span>Related Skill Paths &amp; Roadmaps</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {relatedSkills.map((skill) => (
                    <div
                      key={skill.id}
                      className="rounded-xl border border-white/10 bg-[#050816] p-4"
                    >
                      <h3 className="font-display text-sm font-bold text-white">{skill.title}</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {skill.difficulty} · {skill.durationDays} days
                      </p>
                      <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium">
                        <Link
                          to={`/skill-library/${skill.id}`}
                          className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
                        >
                          <span>View Course</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        <Link
                          to={`/earning-roadmap/${skill.id}`}
                          className="text-violet-300 hover:text-violet-200"
                        >
                          Earning Roadmap
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>
        ) : (
          <div className="mt-10 text-sm text-slate-400">Loading guide...</div>
        )}

        {moreArticles.length > 0 && (
          <section className="mt-12 border-t border-white/10 pt-10">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-cyan-300" />
              <span>More Learning Guides</span>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {moreArticles.map((item) => (
                <Link
                  key={item.id}
                  to={`/blog/${item.slug}`}
                  className="rounded-xl border border-white/10 bg-[#0B1120] p-4 transition-colors hover:border-cyan-400/40"
                >
                  <span className="text-[11px] font-semibold uppercase text-cyan-300">
                    {item.category}
                  </span>
                  <h3 className="mt-2 font-display text-sm font-bold leading-snug text-white">
                    {item.title}
                  </h3>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#050816]/90 py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <span>
            <strong className="font-semibold text-slate-200">PRATIBHA BY PALIWAL</strong> ·{' '}
            {OFFICIAL_BUSINESS_NAME} ·{' '}
            <a href={OFFICIAL_BUSINESS_MAILTO} className="text-cyan-300 underline hover:text-cyan-200">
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
