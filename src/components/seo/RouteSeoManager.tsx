import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  SEO_PUBLIC_ROBOTS,
  SEO_SITE_NAME,
  buildCanonicalUrl,
  buildJsonLdGraphForMeta,
  getClientSiteOrigin,
  resolveSeoMetaForPath,
  serializeJsonLdGraph,
  type SeoBlogArticleInput,
  type SeoPageMeta,
} from '../../lib/seoConfig.ts';

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLdGraph(graph: Array<Record<string, unknown>>): void {
  const existing = document.getElementById('pratibha-jsonld');
  if (!graph.length) {
    if (existing) existing.remove();
    return;
  }
  const script = (existing as HTMLScriptElement | null) || document.createElement('script');
  script.id = 'pratibha-jsonld';
  script.type = 'application/ld+json';
  script.textContent = serializeJsonLdGraph(graph);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoToDocument(
  meta: SeoPageMeta,
  article?: SeoBlogArticleInput | null,
): void {
  if (typeof document === 'undefined') return;
  const origin = getClientSiteOrigin();
  const canonicalUrl = buildCanonicalUrl(meta.path, origin);

  document.title = meta.title;
  setMetaTag('name', 'description', meta.description);
  setMetaTag('name', 'robots', meta.indexable ? SEO_PUBLIC_ROBOTS : 'noindex, nofollow');
  setCanonicalLink(canonicalUrl);

  setMetaTag('property', 'og:site_name', SEO_SITE_NAME);
  setMetaTag('property', 'og:type', meta.ogType);
  setMetaTag('property', 'og:locale', 'en_IN');
  setMetaTag('property', 'og:title', meta.title);
  setMetaTag('property', 'og:description', meta.description);
  setMetaTag('property', 'og:url', canonicalUrl);

  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', meta.title);
  setMetaTag('name', 'twitter:description', meta.description);

  const graph = buildJsonLdGraphForMeta(origin, meta, article);
  setJsonLdGraph(graph);
}

export function RouteSeoManager() {
  const location = useLocation();

  useEffect(() => {
    const meta = resolveSeoMetaForPath(location.pathname);
    applySeoToDocument(meta);
  }, [location.pathname]);

  return null;
}
