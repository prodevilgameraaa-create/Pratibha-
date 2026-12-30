import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { SiteBlockRenderer } from '../components/web-editor/SiteBlockRenderer.tsx';
import { SITE_THEMES, type SiteDocument } from '../lib/siteEditorRules.ts';

interface PublicSiteResponse {
  ok: boolean;
  site?: {
    title: string;
    slug: string;
    publishedAt: string;
    document: SiteDocument;
  };
  error?: string;
}

export default function PublishedSitePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<SiteDocument | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/public/sites/${encodeURIComponent(slug)}`)
      .then((res) => res.json() as Promise<PublicSiteResponse>)
      .then((json) => {
        if (!active) return;
        if (!json.ok || !json.site) {
          setError(json.error || 'Published website not found.');
          return;
        }
        setDoc(json.site.document);
        const home =
          json.site.document.pages.find((p) => p.isHome) ?? json.site.document.pages[0];
        setActivePageId(home?.id ?? null);
      })
      .catch(() => {
        if (active) setError('Unable to load published website right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-[#050816] text-sm text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
        <span>Loading published website...</span>
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050816] px-4 text-center text-[#F8FAFC]">
        <AlertTriangle className="h-8 w-8 text-amber-300" />
        <h1 className="mt-3 font-display text-2xl font-bold">Site Not Available</h1>
        <p className="mt-2 max-w-md text-sm text-slate-300">
          {error || 'This site has not been published yet or has been moved back to draft.'}
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
        >
          Back to PRATIBHA
        </Link>
      </div>
    );
  }

  const theme = SITE_THEMES[doc.themeId] ?? SITE_THEMES.modern;
  const currentPage =
    doc.pages.find((p) => p.id === activePageId) ??
    doc.pages.find((p) => p.isHome) ??
    doc.pages[0];

  const handleNavigate = (href: string) => {
    const clean = href.replace(/^\//, '').split('#')[0];
    if (!clean) {
      const home = doc.pages.find((p) => p.isHome) ?? doc.pages[0];
      if (home) setActivePageId(home.id);
      return;
    }
    const found = doc.pages.find((p) => p.slug === clean);
    if (found) {
      setActivePageId(found.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <main
      className="min-h-screen w-full"
      style={{ backgroundColor: theme.pageBg, color: theme.textPrimary }}
    >
      {currentPage?.blocks.map((block) => (
        <SiteBlockRenderer
          key={block.id}
          block={block}
          theme={theme}
          pages={doc.pages}
          activePageId={currentPage.id}
          viewport="desktop"
          onNavigatePage={handleNavigate}
        />
      ))}
    </main>
  );
}
