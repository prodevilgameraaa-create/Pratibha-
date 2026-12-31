import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createOwnerSeoArticle,
  deleteOwnerSeoArticle,
  fetchOwnerSeoOverview,
  updateOwnerIndexedPageStatus,
  updateOwnerSeoArticle,
  updateOwnerSeoChecklistItem,
  type IndexingStatus,
  type OwnerSeoOverview,
  type SeoArticleRecord,
} from '../../services/seoClient.ts';

type SeoSubView = 'audit' | 'indexing' | 'articles' | 'readiness';

export function OwnerSeoTab({ ownerToken }: { ownerToken: string }) {
  const [overview, setOverview] = useState<OwnerSeoOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [subView, setSubView] = useState<SeoSubView>('audit');

  // Indexing table filter
  const [indexSearch, setIndexSearch] = useState('');
  const [indexFilter, setIndexFilter] = useState<'all' | IndexingStatus>('all');

  // Article editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formMetaTitle, setFormMetaTitle] = useState('');
  const [formMetaDesc, setFormMetaDesc] = useState('');
  const [formCategory, setFormCategory] = useState('Digital Skills');
  const [formExcerpt, setFormExcerpt] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formSkills, setFormSkills] = useState('');
  const [formStatus, setFormStatus] = useState<'draft' | 'published'>('draft');
  const [showEditor, setShowEditor] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOwnerSeoOverview(ownerToken);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SEO overview.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredPages = useMemo(() => {
    if (!overview) return [];
    const q = indexSearch.trim().toLowerCase();
    return overview.indexedPages.filter((p) => {
      if (indexFilter !== 'all' && p.status !== indexFilter) return false;
      if (!q) return true;
      return (
        p.urlPath.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.kind.toLowerCase().includes(q)
      );
    });
  }, [overview, indexSearch, indexFilter]);

  const handleStatusChange = async (urlPath: string, status: IndexingStatus, note?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateOwnerIndexedPageStatus({ ownerToken, urlPath, status, note });
      setOverview((prev) => {
        if (!prev) return prev;
        const nextPages = prev.indexedPages.map((p) => (p.urlPath === urlPath ? updated : p));
        const counts: Record<IndexingStatus, number> = {
          pending: 0,
          submitted: 0,
          indexed: 0,
          excluded: 0,
        };
        for (const p of nextPages) counts[p.status]++;
        return { ...prev, indexedPages: nextPages, indexedCounts: counts };
      });
      setNotice(`Updated indexing status for ${urlPath} → ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update indexing status.');
    } finally {
      setBusy(false);
    }
  };

  const handleChecklistToggle = async (key: string, completed: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await updateOwnerSeoChecklistItem({ ownerToken, key, completed });
      setOverview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          checklist: prev.checklist.map((item) =>
            item.key === key ? { ...item, completed } : item,
          ),
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update checklist item.');
    } finally {
      setBusy(false);
    }
  };

  const openNewArticleForm = () => {
    setEditingId(null);
    setFormTitle('');
    setFormSlug('');
    setFormMetaTitle('');
    setFormMetaDesc('');
    setFormCategory('Digital Skills');
    setFormExcerpt('');
    setFormBody('');
    setFormSkills('');
    setFormStatus('draft');
    setShowEditor(true);
  };

  const openEditArticleForm = (article: SeoArticleRecord) => {
    setEditingId(article.id);
    setFormTitle(article.title);
    setFormSlug(article.slug);
    setFormMetaTitle(article.metaTitle ?? '');
    setFormMetaDesc(article.metaDescription ?? '');
    setFormCategory(article.category);
    setFormExcerpt(article.excerpt);
    setFormBody(article.bodyMarkdown);
    setFormSkills(article.relatedSkillIds.join(', '));
    setFormStatus(article.status);
    setShowEditor(true);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const relatedSkillIds = formSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      title: formTitle.trim(),
      slug: formSlug.trim() || undefined,
      metaTitle: formMetaTitle.trim() || undefined,
      metaDescription: formMetaDesc.trim() || undefined,
      category: formCategory.trim() || 'Digital Skills',
      excerpt: formExcerpt.trim() || undefined,
      bodyMarkdown: formBody.trim(),
      relatedSkillIds,
      status: formStatus,
    };
    try {
      if (editingId) {
        await updateOwnerSeoArticle({ ownerToken, id: editingId, payload });
        setNotice('Article updated.');
      } else {
        await createOwnerSeoArticle({ ownerToken, payload });
        setNotice('Article created.');
      }
      setShowEditor(false);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save article.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (article: SeoArticleRecord) => {
    const nextStatus: 'draft' | 'published' =
      article.status === 'published' ? 'draft' : 'published';
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await updateOwnerSeoArticle({
        ownerToken,
        id: article.id,
        payload: { status: nextStatus },
      });
      setNotice(`Article "${article.title}" set to ${nextStatus}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change article status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArticle = async (article: SeoArticleRecord) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await deleteOwnerSeoArticle({ ownerToken, id: article.id });
      setNotice(`Deleted "${article.title}".`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete article.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0B1120] p-6 text-sm text-slate-300">
        Running live SEO audit across public URLs...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-200">
        {error || 'Unable to load SEO overview.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">SEO &amp; Search Console Control</h2>
          <p className="mt-1 text-xs text-slate-400">
            Real metadata audits, sitemap status, blog publishing, and manual indexing tracking. Zero fake rankings or traffic stats.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => void loadOverview()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Re-run Live Audit</span>
        </button>
      </div>

      {(error || notice) && (
        <div
          role={error ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            error
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              : 'border-cyan-400/35 bg-cyan-500/10 text-cyan-100'
          }`}
        >
          {error || notice}
        </div>
      )}

      {/* Top Real Metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4">
          <p className="text-[11px] font-medium text-slate-400">Sitemap URLs</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-white">
            {overview.sitemapStatus.urlCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {overview.sitemapStatus.privateExcludedCount} private paths blocked
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4">
          <p className="text-[11px] font-medium text-slate-400">Valid Metadata</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-300">
            {overview.audit.validMetadataCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {overview.audit.missingTitles} missing titles · {overview.audit.missingDescriptions} missing desc
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4">
          <p className="text-[11px] font-medium text-slate-400">Issues / Links</p>
          <p className={`mt-1 font-mono-num text-2xl font-bold ${overview.audit.errorsCount > 0 ? 'text-rose-300' : 'text-cyan-300'}`}>
            {overview.audit.errorsCount} errors
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {overview.audit.brokenInternalLinks} broken links · {overview.audit.warningsCount} warnings
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4">
          <p className="text-[11px] font-medium text-slate-400">Blog Articles</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-white">
            {overview.sitemapStatus.publishedBlogCount} live
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {overview.sitemapStatus.draftBlogCount} draft(s)
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4">
          <p className="text-[11px] font-medium text-slate-400">Manually Indexed</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-violet-300">
            {overview.indexedCounts.indexed}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {overview.indexedCounts.submitted} submitted · {overview.indexedCounts.pending} pending
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'audit', label: 'Audit & Checklist' },
            { id: 'indexing', label: `Indexed Pages (${overview.indexedPages.length})` },
            { id: 'articles', label: `Blog & Guides (${overview.articles.length})` },
            { id: 'readiness', label: 'Search Console Readiness' },
          ] as Array<{ id: SeoSubView; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubView(tab.id)}
            className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subView === tab.id
                ? 'bg-[#7C3AED] text-white'
                : 'border border-white/10 bg-[#0B1120] text-slate-300 hover:border-white/25'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subView === 'audit' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <section className="rounded-xl border border-white/10 bg-[#0B1120] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-white">Sitemap &amp; Metadata Breakdown</h3>
                <div className="flex gap-2 text-xs">
                  <a
                    href="/sitemap.xml"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 underline"
                  >
                    <span>sitemap.xml</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="/robots.txt"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 underline"
                  >
                    <span>robots.txt</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Static Public Pages</dt>
                  <dd className="mt-1 font-mono-num text-base font-semibold text-white">
                    {overview.sitemapStatus.staticPagesCount}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Skill Course Pages</dt>
                  <dd className="mt-1 font-mono-num text-base font-semibold text-white">
                    {overview.sitemapStatus.skillPagesCount}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Earning Roadmaps</dt>
                  <dd className="mt-1 font-mono-num text-base font-semibold text-white">
                    {overview.sitemapStatus.roadmapPagesCount}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Duplicate Titles</dt>
                  <dd className="mt-1 font-mono-num text-base font-semibold text-white">
                    {overview.audit.duplicateTitles}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Duplicate Desc</dt>
                  <dd className="mt-1 font-mono-num text-base font-semibold text-white">
                    {overview.audit.duplicateDescriptions}
                  </dd>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#050816] p-3">
                  <dt className="text-slate-400">Broken Blog Links</dt>
                  <dd className="mt-1 font-mono-num text-base font-semibold text-white">
                    {overview.audit.brokenInternalLinks}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-xl border border-white/10 bg-[#0B1120] p-5">
              <h3 className="font-display text-base font-bold text-white">Audit Issues &amp; Warnings</h3>
              {overview.audit.issues.length === 0 ? (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  <span>All {overview.audit.totalPublicUrls} public URLs passed title, description, uniqueness, and internal link checks.</span>
                </div>
              ) : (
                <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-xs">
                  {overview.audit.issues.slice(0, 60).map((issue, idx) => (
                    <li
                      key={`${issue.path}-${issue.code}-${idx}`}
                      className={`rounded-lg border p-3 ${
                        issue.severity === 'error'
                          ? 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                          : 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-mono-num font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{issue.path}</span>
                      </div>
                      <p className="mt-1 opacity-90">{issue.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-white/10 bg-[#0B1120] p-5 lg:col-span-5">
            <h3 className="font-display text-base font-bold text-white">SEO Audit Checklist</h3>
            <p className="mt-1 text-xs text-slate-400">
              Track real manual steps completed in Google Search Console and PageSpeed Insights.
            </p>
            <ul className="mt-4 space-y-3">
              {overview.checklist.map((item) => (
                <li
                  key={item.key}
                  className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#050816] p-3"
                >
                  <input
                    id={`seo-check-${item.key}`}
                    type="checkbox"
                    checked={item.completed}
                    disabled={busy}
                    onChange={(e) => void handleChecklistToggle(item.key, e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-cyan-400"
                  />
                  <label htmlFor={`seo-check-${item.key}`} className="cursor-pointer text-xs">
                    <span className={`font-semibold ${item.completed ? 'text-emerald-300 line-through' : 'text-white'}`}>
                      {item.label}
                    </span>
                    <p className="mt-1 leading-relaxed text-slate-400">{item.description}</p>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {subView === 'indexing' && (
        <section className="rounded-xl border border-white/10 bg-[#0B1120] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">Manual Indexed Page Tracking</h3>
              <p className="mt-1 text-xs text-slate-400">
                Record actual indexing statuses after checking URLs in Google Search Console.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative">
                <span className="sr-only">Filter URLs</span>
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={indexSearch}
                  onChange={(e) => setIndexSearch(e.target.value)}
                  placeholder="Search URL or title..."
                  className="min-h-[36px] rounded-lg border border-white/15 bg-[#050816] pr-3 pl-8 text-xs text-white placeholder:text-slate-500"
                />
              </label>
              <select
                value={indexFilter}
                onChange={(e) => setIndexFilter(e.target.value as 'all' | IndexingStatus)}
                className="min-h-[36px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="submitted">Submitted</option>
                <option value="indexed">Indexed</option>
                <option value="excluded">Excluded</option>
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="px-3 py-2.5 font-medium">Public URL</th>
                  <th className="px-3 py-2.5 font-medium">Type</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredPages.slice(0, 80).map((page) => (
                  <tr key={page.urlPath} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2.5">
                      <Link
                        to={page.urlPath}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-mono-num text-cyan-300 hover:underline"
                      >
                        <Link2 className="h-3 w-3 shrink-0" />
                        <span>{page.urlPath}</span>
                      </Link>
                      <p className="mt-0.5 text-[11px] text-slate-400 truncate max-w-md">{page.title}</p>
                    </td>
                    <td className="px-3 py-2.5 capitalize text-slate-300">{page.kind}</td>
                    <td className="px-3 py-2.5">
                      <select
                        value={page.status}
                        disabled={busy}
                        onChange={(e) =>
                          void handleStatusChange(page.urlPath, e.target.value as IndexingStatus, page.note)
                        }
                        className="min-h-[32px] rounded border border-white/15 bg-[#050816] px-2 text-xs text-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="submitted">Submitted</option>
                        <option value="indexed">Indexed</option>
                        <option value="excluded">Excluded</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 font-mono-num text-[11px] text-slate-400">
                      {page.lastCheckedAt
                        ? new Date(page.lastCheckedAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredPages.length > 80 && (
              <p className="mt-3 text-[11px] text-slate-500">
                Showing first 80 of {filteredPages.length} matching URLs. Use search to narrow results.
              </p>
            )}
          </div>
        </section>
      )}

      {subView === 'articles' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">Educational Blog Publishing</h3>
              <p className="mt-1 text-xs text-slate-400">
                Published articles automatically appear on /blog and inside /sitemap.xml.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewArticleForm}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Article</span>
            </button>
          </div>

          {showEditor && (
            <form
              onSubmit={(e) => void handleSaveArticle(e)}
              className="space-y-4 rounded-xl border border-cyan-400/30 bg-[#0B1120] p-5 text-xs"
            >
              <h4 className="font-display text-sm font-bold text-white">
                {editingId ? 'Edit Article' : 'Create New Educational Guide'}
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-slate-300">Title *</span>
                  <input
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">URL Slug (optional)</span>
                  <input
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value)}
                    placeholder="auto-generated-from-title"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">SEO Meta Title (30–60 chars)</span>
                  <input
                    value={formMetaTitle}
                    onChange={(e) => setFormMetaTitle(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">Category</span>
                  <input
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-white"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-slate-300">SEO Meta Description (120–160 chars)</span>
                <input
                  value={formMetaDesc}
                  onChange={(e) => setFormMetaDesc(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">Summary Excerpt</span>
                <input
                  value={formExcerpt}
                  onChange={(e) => setFormExcerpt(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-300">Body Content (Markdown: ## headings, lists, **bold**, [links](/skill-library/...)) *</span>
                <textarea
                  required
                  rows={8}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#050816] p-3 font-mono-num text-white"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-slate-300">Related Skill IDs (comma-separated)</span>
                  <input
                    value={formSkills}
                    onChange={(e) => setFormSkills(e.target.value)}
                    placeholder="canva-poster-design, content-writing"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">Publishing Status</span>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'draft' | 'published')}
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-white"
                  >
                    <option value="draft">Draft (hidden from sitemap)</option>
                    <option value="published">Published (live &amp; in sitemap)</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[38px] rounded-lg bg-[#7C3AED] px-4 py-2 font-semibold text-white hover:bg-[#6D28D9]"
                >
                  {editingId ? 'Save Changes' : 'Create Article'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="min-h-[38px] rounded-lg border border-white/15 px-4 py-2 text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {overview.articles.map((article) => (
              <div
                key={article.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0B1120] p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4 w-4 text-cyan-300 shrink-0" />
                    <span className="font-display text-sm font-bold text-white">{article.title}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        article.status === 'published'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {article.status}
                    </span>
                  </div>
                  <p className="mt-1 font-mono-num text-[11px] text-slate-400">
                    /blog/{article.slug} · {article.category} · {article.readingTimeMinutes} min read
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {article.status === 'published' && (
                    <Link
                      to={`/blog/${article.slug}`}
                      target="_blank"
                      className="inline-flex min-h-[32px] items-center gap-1 rounded border border-cyan-400/35 px-2.5 text-cyan-200 hover:bg-cyan-500/10"
                    >
                      <span>View</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleTogglePublish(article)}
                    className="min-h-[32px] rounded border border-white/15 px-2.5 text-slate-200 hover:border-white/30"
                  >
                    {article.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditArticleForm(article)}
                    className="min-h-[32px] rounded border border-white/15 px-2.5 text-slate-200 hover:border-white/30"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteArticle(article)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded border border-rose-500/35 px-2.5 text-rose-200 hover:bg-rose-500/10"
                    aria-label={`Delete ${article.title}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {subView === 'readiness' && (
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#0B1120] p-5">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-cyan-300" />
            <h3 className="font-display text-base font-bold text-white">
              Google Search Console Integration Readiness
            </h3>
          </div>
          <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
            {overview.searchConsoleReadiness.statusMessage}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                label: 'HTML Verification File (public/)',
                ok: overview.verificationFilePresent,
                detail: overview.verificationFileUrl,
              },
              {
                label: 'Verification File in Build Output (dist/)',
                ok: overview.verificationFileInDist,
                detail: 'Copied automatically by Vite build',
              },
              {
                label: 'Dynamic /sitemap.xml',
                ok: overview.searchConsoleReadiness.sitemapReady,
                detail: overview.sitemapUrl,
              },
              {
                label: 'Crawler /robots.txt',
                ok: overview.searchConsoleReadiness.robotsReady,
                detail: overview.robotsUrl,
              },
              {
                label: 'APP_URL Configured',
                ok: overview.searchConsoleReadiness.appUrlConfigured,
                detail: overview.siteOrigin,
              },
              {
                label: 'Live Search Performance API',
                ok: overview.searchConsoleReadiness.liveApiConnected,
                detail: 'Not connected — view clicks & rankings directly in Search Console',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-start justify-between gap-3 rounded-lg border border-white/10 bg-[#050816] p-3.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white">{row.label}</p>
                  <p className="mt-1 truncate font-mono-num text-[11px] text-slate-400">
                    {row.detail}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    row.ok
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {row.ok ? 'Ready' : 'Manual'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
