import React, { useState } from 'react';
import {
  ArrowRight,
  Image as ImageIcon,
  Mail,
  Play,
  Quote,
} from 'lucide-react';
import {
  parseVideoEmbedUrl,
  sanitizeSafeUrl,
  type SiteBlock,
  type SitePage,
  type SiteThemeConfig,
  type SiteViewportMode,
} from '../../lib/siteEditorRules.ts';

interface SiteBlockRendererProps {
  block: SiteBlock;
  theme: SiteThemeConfig;
  pages: SitePage[];
  activePageId?: string;
  viewport: SiteViewportMode;
  editable?: boolean;
  onNavigatePage?: (slugOrHref: string) => void;
  onUpdateProp?: (key: string, value: unknown) => void;
}

export function SiteBlockRenderer({
  block,
  theme,
  pages,
  activePageId,
  viewport,
  editable = false,
  onNavigatePage,
  onUpdateProp,
}: SiteBlockRendererProps) {
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const p = block.props;
  const s = block.styles;
  const isMobile = viewport === 'mobile';
  const isTablet = viewport === 'tablet';

  const padY = s.paddingY ?? 24;
  const padX = isMobile ? Math.min(s.paddingX ?? 20, 16) : s.paddingX ?? 24;
  const textAlign = s.align ?? 'left';
  const radius = s.borderRadiusPx ?? theme.radiusPx;
  const wrapperStyle: React.CSSProperties = {
    backgroundColor: s.backgroundColor || 'transparent',
    color: s.textColor || theme.textPrimary,
    paddingTop: `${padY}px`,
    paddingBottom: `${padY}px`,
    paddingLeft: `${padX}px`,
    paddingRight: `${padX}px`,
    marginTop: s.marginTop ? `${s.marginTop}px` : undefined,
    marginBottom: s.marginBottom ? `${s.marginBottom}px` : undefined,
    textAlign,
    width: s.widthPct && s.widthPct < 100 ? `${s.widthPct}%` : '100%',
    marginLeft: s.widthPct && s.widthPct < 100 ? 'auto' : undefined,
    marginRight: s.widthPct && s.widthPct < 100 ? 'auto' : undefined,
    fontFamily: theme.bodyFont,
  };

  const inlineEditProps = (key: string) =>
    editable && onUpdateProp
      ? {
          contentEditable: true,
          suppressContentEditableWarning: true,
          onBlur: (e: React.FocusEvent<HTMLElement>) => {
            onUpdateProp(key, e.currentTarget.textContent || '');
          },
          onClick: (e: React.MouseEvent) => e.stopPropagation(),
        }
      : {};

  const handleLinkClick = (e: React.MouseEvent, hrefRaw: unknown) => {
    const href = sanitizeSafeUrl(hrefRaw);
    if (editable) {
      e.preventDefault();
      return;
    }
    if (onNavigatePage && (href.startsWith('/') || pages.some((pg) => `/${pg.slug}` === href || pg.slug === href))) {
      e.preventDefault();
      onNavigatePage(href);
    }
  };

  switch (block.type) {
    case 'navigation': {
      const navPages = pages.filter((pg) => pg.showInNav);
      return (
        <header
          style={{
            ...wrapperStyle,
            backgroundColor: s.backgroundColor || theme.surfaceBg,
            borderBottom: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          <div className={`mx-auto flex max-w-5xl items-center justify-between gap-4 ${isMobile ? 'flex-col items-start' : 'flex-wrap'}`}>
            <span
              className="text-base font-bold tracking-tight"
              style={{ fontFamily: theme.headingFont, color: s.textColor || theme.textPrimary }}
              {...inlineEditProps('brand')}
            >
              {String(p.brand || 'My Studio')}
            </span>
            <nav className="flex flex-wrap items-center gap-4 text-xs font-medium">
              {navPages.map((pg) => {
                const isActive = pg.id === activePageId;
                return (
                  <a
                    key={pg.id}
                    href={pg.isHome ? '/' : `/${pg.slug}`}
                    onClick={(e) => handleLinkClick(e, pg.isHome ? '/' : `/${pg.slug}`)}
                    style={{
                      color: isActive ? theme.accent : theme.textSecondary,
                      fontWeight: isActive ? 700 : 500,
                    }}
                    className="transition-opacity hover:opacity-80"
                  >
                    {pg.title}
                  </a>
                );
              })}
              {Boolean(p.showCta) && (
                <a
                  href={sanitizeSafeUrl(p.ctaHref)}
                  onClick={(e) => handleLinkClick(e, p.ctaHref)}
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.buttonText,
                    borderRadius: `${Math.max(6, radius - 4)}px`,
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold"
                >
                  {String(p.ctaLabel || 'Contact')}
                </a>
              )}
            </nav>
          </div>
        </header>
      );
    }

    case 'hero': {
      const headingSize = s.fontSizePx ?? (isMobile ? 28 : isTablet ? 36 : 44);
      return (
        <section
          style={{
            ...wrapperStyle,
            backgroundColor: s.backgroundColor || theme.surfaceBg,
            borderBottom: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          <div className="mx-auto max-w-3xl">
            {Boolean(p.eyebrow) && (
              <span
                className="inline-block px-3 py-1 text-[11px] font-bold uppercase tracking-widest"
                style={{
                  backgroundColor: theme.accentSoft,
                  color: theme.accent,
                  borderRadius: '999px',
                }}
                {...inlineEditProps('eyebrow')}
              >
                {String(p.eyebrow)}
              </span>
            )}
            <h1
              className="mt-4 font-bold leading-tight tracking-tight"
              style={{
                fontFamily: theme.headingFont,
                fontSize: `${headingSize}px`,
                color: s.textColor || theme.textPrimary,
              }}
              {...inlineEditProps('heading')}
            >
              {String(p.heading || 'Build Something Remarkable')}
            </h1>
            <p
              className="mt-4 text-sm leading-relaxed sm:text-base"
              style={{ color: theme.textSecondary }}
              {...inlineEditProps('subheading')}
            >
              {String(p.subheading || '')}
            </p>
            <div className={`mt-7 flex flex-wrap gap-3 ${textAlign === 'center' ? 'justify-center' : textAlign === 'right' ? 'justify-end' : 'justify-start'}`}>
              {Boolean(p.ctaLabel) && (
                <a
                  href={sanitizeSafeUrl(p.ctaHref)}
                  onClick={(e) => handleLinkClick(e, p.ctaHref)}
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.buttonText,
                    borderRadius: `${radius}px`,
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 px-5 py-2.5 text-sm font-semibold"
                >
                  <span>{String(p.ctaLabel)}</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              )}
              {Boolean(p.secondaryLabel) && (
                <a
                  href={sanitizeSafeUrl(p.secondaryHref)}
                  onClick={(e) => handleLinkClick(e, p.secondaryHref)}
                  style={{
                    border: `1px solid ${theme.surfaceBorder}`,
                    color: theme.textPrimary,
                    borderRadius: `${radius}px`,
                  }}
                  className="inline-flex min-h-[42px] items-center px-5 py-2.5 text-sm font-semibold"
                >
                  {String(p.secondaryLabel)}
                </a>
              )}
            </div>
          </div>
        </section>
      );
    }

    case 'heading': {
      const level = String(p.level || 'h2');
      const size = s.fontSizePx ?? (level === 'h1' ? 36 : level === 'h3' ? 20 : 28);
      return (
        <div style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            <h2
              className="font-bold leading-snug tracking-tight"
              style={{
                fontFamily: theme.headingFont,
                fontSize: `${isMobile ? Math.max(20, size - 6) : size}px`,
                color: s.textColor || theme.textPrimary,
              }}
              {...inlineEditProps('text')}
            >
              {String(p.text || 'Heading')}
            </h2>
          </div>
        </div>
      );
    }

    case 'text': {
      return (
        <div style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            <p
              className="leading-relaxed"
              style={{
                fontSize: `${s.fontSizePx ?? 16}px`,
                color: s.textColor || theme.textSecondary,
              }}
              {...inlineEditProps('text')}
            >
              {String(p.text || '')}
            </p>
          </div>
        </div>
      );
    }

    case 'button': {
      const variant = p.variant === 'outline' ? 'outline' : 'primary';
      return (
        <div style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            <a
              href={sanitizeSafeUrl(p.href)}
              onClick={(e) => handleLinkClick(e, p.href)}
              style={
                variant === 'outline'
                  ? {
                      border: `1.5px solid ${theme.accent}`,
                      color: theme.accent,
                      borderRadius: `${radius}px`,
                    }
                  : {
                      backgroundColor: theme.accent,
                      color: theme.buttonText,
                      borderRadius: `${radius}px`,
                    }
              }
              className="inline-flex min-h-[40px] items-center gap-2 px-5 py-2 text-sm font-semibold"
            >
              <span {...inlineEditProps('text')}>{String(p.text || 'Get Started')}</span>
            </a>
          </div>
        </div>
      );
    }

    case 'divider': {
      const thickness = Number(p.thicknessPx) || 1;
      return (
        <div style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            <hr
              style={{
                border: 'none',
                borderTop: `${Math.max(1, Math.min(8, thickness))}px solid ${theme.surfaceBorder}`,
              }}
            />
          </div>
        </div>
      );
    }

    case 'spacer': {
      const h = Number(p.heightPx) || s.minHeightPx || 48;
      return (
        <div
          style={{ height: `${Math.max(12, Math.min(240, h))}px`, width: '100%' }}
          className={editable ? 'flex items-center justify-center border border-dashed border-slate-500/30 text-[10px] text-slate-400' : ''}
        >
          {editable ? `Spacer (${h}px)` : null}
        </div>
      );
    }

    case 'image': {
      const src = typeof p.src === 'string' && p.src.trim() ? sanitizeSafeUrl(p.src) : '';
      return (
        <figure style={wrapperStyle}>
          <div className="mx-auto max-w-4xl">
            {src && src !== '#' ? (
              <img
                src={src}
                alt={String(p.alt || 'Site image')}
                loading="lazy"
                className="mx-auto max-h-[460px] w-full object-cover"
                style={{ borderRadius: `${radius}px`, border: `1px solid ${theme.surfaceBorder}` }}
              />
            ) : (
              <div
                className="flex min-h-[200px] flex-col items-center justify-center gap-2 text-xs"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1.5px dashed ${theme.surfaceBorder}`,
                  borderRadius: `${radius}px`,
                  color: theme.textSecondary,
                }}
              >
                <ImageIcon className="h-7 w-7 opacity-60" />
                <span>Select this block to pick or upload an image from Assets.</span>
              </div>
            )}
            {Boolean(p.caption) && (
              <figcaption
                className="mt-2.5 text-xs"
                style={{ color: theme.textSecondary }}
                {...inlineEditProps('caption')}
              >
                {String(p.caption)}
              </figcaption>
            )}
          </div>
        </figure>
      );
    }

    case 'gallery': {
      const items = Array.isArray(p.items)
        ? (p.items as Array<{ src?: string; alt?: string; caption?: string }>)
        : [];
      return (
        <section style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            {Boolean(p.title) && (
              <h3
                className="mb-5 text-xl font-bold"
                style={{ fontFamily: theme.headingFont, color: s.textColor || theme.textPrimary }}
                {...inlineEditProps('title')}
              >
                {String(p.title)}
              </h3>
            )}
            <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : isTablet ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {items.map((item, idx) => {
                const src = typeof item?.src === 'string' && item.src.trim() ? sanitizeSafeUrl(item.src) : '';
                return (
                  <div
                    key={idx}
                    className="overflow-hidden"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      border: `1px solid ${theme.surfaceBorder}`,
                      borderRadius: `${radius}px`,
                    }}
                  >
                    {src && src !== '#' ? (
                      <img
                        src={src}
                        alt={String(item.alt || `Gallery item ${idx + 1}`)}
                        loading="lazy"
                        className="h-44 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-44 items-center justify-center text-xs opacity-60">
                        <ImageIcon className="h-6 w-6" />
                      </div>
                    )}
                    {item.caption && (
                      <p className="p-3 text-xs" style={{ color: theme.textSecondary }}>
                        {item.caption}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      );
    }

    case 'two-column': {
      return (
        <section style={wrapperStyle}>
          <div className={`mx-auto grid max-w-5xl gap-5 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <div
              className="p-6"
              style={{
                backgroundColor: theme.surfaceBg,
                border: `1px solid ${theme.surfaceBorder}`,
                borderRadius: `${radius}px`,
              }}
            >
              <h3
                className="text-lg font-bold"
                style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}
                {...inlineEditProps('leftTitle')}
              >
                {String(p.leftTitle || 'Column One')}
              </h3>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: theme.textSecondary }}
                {...inlineEditProps('leftBody')}
              >
                {String(p.leftBody || '')}
              </p>
            </div>
            <div
              className="p-6"
              style={{
                backgroundColor: theme.surfaceBg,
                border: `1px solid ${theme.surfaceBorder}`,
                borderRadius: `${radius}px`,
              }}
            >
              <h3
                className="text-lg font-bold"
                style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}
                {...inlineEditProps('rightTitle')}
              >
                {String(p.rightTitle || 'Column Two')}
              </h3>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: theme.textSecondary }}
                {...inlineEditProps('rightBody')}
              >
                {String(p.rightBody || '')}
              </p>
            </div>
          </div>
        </section>
      );
    }

    case 'three-column': {
      const cols = Array.isArray(p.columns)
        ? (p.columns as Array<{ title?: string; body?: string }>)
        : [];
      return (
        <section style={wrapperStyle}>
          <div className={`mx-auto grid max-w-5xl gap-4 ${isMobile ? 'grid-cols-1' : isTablet ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {cols.map((col, idx) => (
              <div
                key={idx}
                className="p-5"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1px solid ${theme.surfaceBorder}`,
                  borderRadius: `${radius}px`,
                }}
              >
                <h3 className="text-base font-bold" style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}>
                  {col.title || `Column ${idx + 1}`}
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: theme.textSecondary }}>
                  {col.body || ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      );
    }

    case 'feature-cards': {
      const cards = Array.isArray(p.cards)
        ? (p.cards as Array<{ tag?: string; title?: string; description?: string }>)
        : [];
      return (
        <section style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            {Boolean(p.heading) && (
              <h3
                className="mb-6 text-2xl font-bold tracking-tight"
                style={{ fontFamily: theme.headingFont, color: s.textColor || theme.textPrimary }}
                {...inlineEditProps('heading')}
              >
                {String(p.heading)}
              </h3>
            )}
            <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : isTablet ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {cards.map((card, idx) => (
                <article
                  key={idx}
                  className="p-5"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    border: `1px solid ${theme.surfaceBorder}`,
                    borderRadius: `${radius}px`,
                  }}
                >
                  {card.tag && (
                    <span
                      className="text-xs font-bold"
                      style={{ color: theme.accent }}
                    >
                      {card.tag}
                    </span>
                  )}
                  <h4 className="mt-2 text-base font-bold" style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}>
                    {card.title || `Feature ${idx + 1}`}
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed" style={{ color: theme.textSecondary }}>
                    {card.description || ''}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case 'testimonials': {
      const items = Array.isArray(p.items)
        ? (p.items as Array<{ quote?: string; author?: string; role?: string }>)
        : [];
      return (
        <section style={wrapperStyle}>
          <div className="mx-auto max-w-5xl">
            {Boolean(p.heading) && (
              <h3
                className="mb-5 text-2xl font-bold tracking-tight"
                style={{ fontFamily: theme.headingFont, color: s.textColor || theme.textPrimary }}
                {...inlineEditProps('heading')}
              >
                {String(p.heading)}
              </h3>
            )}
            <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {items.map((item, idx) => (
                <blockquote
                  key={idx}
                  className="p-6"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    border: `1px solid ${theme.surfaceBorder}`,
                    borderRadius: `${radius}px`,
                  }}
                >
                  <Quote className="h-5 w-5 opacity-60" style={{ color: theme.accent }} />
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: theme.textPrimary }}>
                    “{item.quote || ''}”
                  </p>
                  <footer className="mt-4 text-xs" style={{ color: theme.textSecondary }}>
                    <strong style={{ color: theme.textPrimary }}>{item.author || 'Guest'}</strong>
                    {item.role ? ` · ${item.role}` : ''}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case 'contact-form': {
      return (
        <section style={wrapperStyle}>
          <div
            className="mx-auto max-w-xl p-6 sm:p-8"
            style={{
              backgroundColor: theme.surfaceBg,
              border: `1px solid ${theme.surfaceBorder}`,
              borderRadius: `${radius}px`,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: theme.accent }}>
              <Mail className="h-4 w-4" />
              <span>Contact</span>
            </div>
            <h3
              className="mt-2 text-2xl font-bold"
              style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}
              {...inlineEditProps('heading')}
            >
              {String(p.heading || 'Get in Touch')}
            </h3>
            <p className="mt-1.5 text-sm" style={{ color: theme.textSecondary }} {...inlineEditProps('subheading')}>
              {String(p.subheading || '')}
            </p>
            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!contactEmail.includes('@') || contactMsg.trim().length < 5) return;
                setContactSent(true);
              }}
            >
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => {
                  setContactEmail(e.target.value);
                  setContactSent(false);
                }}
                placeholder={String(p.emailPlaceholder || 'you@example.com')}
                className="min-h-[42px] w-full rounded-lg px-3.5 py-2 text-sm"
                style={{
                  backgroundColor: theme.pageBg,
                  color: theme.textPrimary,
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              />
              <textarea
                rows={3}
                value={contactMsg}
                onChange={(e) => {
                  setContactMsg(e.target.value);
                  setContactSent(false);
                }}
                placeholder="Write your message..."
                className="w-full rounded-lg px-3.5 py-2 text-sm"
                style={{
                  backgroundColor: theme.pageBg,
                  color: theme.textPrimary,
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              />
              <button
                type="submit"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.buttonText,
                  borderRadius: `${radius}px`,
                }}
                className="min-h-[42px] w-full px-5 py-2 text-sm font-semibold"
              >
                {String(p.buttonLabel || 'Send Message')}
              </button>
              {contactSent && (
                <p className="text-xs font-medium" style={{ color: theme.accent }}>
                  Message validated locally. Connect an email/form webhook to deliver live submissions.
                </p>
              )}
              {Boolean(p.note) && (
                <p className="text-[11px] opacity-75" style={{ color: theme.textSecondary }}>
                  {String(p.note)}
                </p>
              )}
            </form>
          </div>
        </section>
      );
    }

    case 'video-embed': {
      const embedUrl = parseVideoEmbedUrl(p.url);
      return (
        <section style={wrapperStyle}>
          <div className="mx-auto max-w-4xl">
            {Boolean(p.title) && (
              <h3
                className="mb-3 text-xl font-bold"
                style={{ fontFamily: theme.headingFont, color: s.textColor || theme.textPrimary }}
                {...inlineEditProps('title')}
              >
                {String(p.title)}
              </h3>
            )}
            {embedUrl ? (
              <div
                className="aspect-video w-full overflow-hidden"
                style={{ borderRadius: `${radius}px`, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <iframe
                  src={embedUrl}
                  title={String(p.title || 'Embedded video')}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : (
              <div
                className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-xs"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1.5px dashed ${theme.surfaceBorder}`,
                  borderRadius: `${radius}px`,
                  color: theme.textSecondary,
                }}
              >
                <Play className="h-8 w-8 opacity-60" />
                <span>Paste a valid YouTube or Vimeo link in the properties panel.</span>
              </div>
            )}
            {Boolean(p.caption) && (
              <p className="mt-2 text-xs" style={{ color: theme.textSecondary }}>
                {String(p.caption)}
              </p>
            )}
          </div>
        </section>
      );
    }

    case 'social-links': {
      const links = Array.isArray(p.links)
        ? (p.links as Array<{ label?: string; href?: string }>)
        : [];
      return (
        <section style={wrapperStyle}>
          <div className="mx-auto max-w-4xl">
            {Boolean(p.heading) && (
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: theme.textSecondary }}>
                {String(p.heading)}
              </p>
            )}
            <div className={`flex flex-wrap gap-3 ${textAlign === 'center' ? 'justify-center' : textAlign === 'right' ? 'justify-end' : 'justify-start'}`}>
              {links.map((lk, idx) => (
                <a
                  key={idx}
                  href={sanitizeSafeUrl(lk.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (editable) e.preventDefault();
                  }}
                  style={{
                    backgroundColor: theme.surfaceBg,
                    border: `1px solid ${theme.surfaceBorder}`,
                    color: theme.textPrimary,
                    borderRadius: `${Math.max(8, radius - 4)}px`,
                  }}
                  className="px-4 py-2 text-xs font-semibold"
                >
                  {lk.label || 'Link'}
                </a>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case 'footer': {
      const links = Array.isArray(p.links)
        ? (p.links as Array<{ label?: string; href?: string }>)
        : [];
      return (
        <footer
          style={{
            ...wrapperStyle,
            backgroundColor: s.backgroundColor || theme.surfaceBg,
            borderTop: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          <div className={`mx-auto flex max-w-5xl items-center justify-between gap-4 text-xs ${isMobile ? 'flex-col items-start' : 'flex-wrap'}`}>
            <div>
              <p className="font-bold" style={{ fontFamily: theme.headingFont, color: theme.textPrimary }} {...inlineEditProps('brand')}>
                {String(p.brand || 'My Studio')}
              </p>
              <p className="mt-1" style={{ color: theme.textSecondary }} {...inlineEditProps('copyright')}>
                {String(p.copyright || '')}
              </p>
            </div>
            <div className="flex flex-wrap gap-4" style={{ color: theme.textSecondary }}>
              {links.map((lk, idx) => (
                <a
                  key={idx}
                  href={sanitizeSafeUrl(lk.href)}
                  onClick={(e) => handleLinkClick(e, lk.href)}
                  className="hover:opacity-80"
                >
                  {lk.label || 'Link'}
                </a>
              ))}
            </div>
          </div>
        </footer>
      );
    }

    default:
      return null;
  }
}
