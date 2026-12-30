import React from 'react';
import { Copy, Sliders, Trash2 } from 'lucide-react';
import type { SiteBlock, SiteBlockStyles } from '../../lib/siteEditorRules.ts';
import type { ServerAssetItem } from './EditorLeftSidebar.tsx';

interface EditorPropertiesPanelProps {
  block: SiteBlock | null;
  assets: ServerAssetItem[];
  onUpdateProp: (key: string, value: unknown) => void;
  onUpdateStyle: (patch: Partial<SiteBlockStyles>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function EditorPropertiesPanel({
  block,
  assets,
  onUpdateProp,
  onUpdateStyle,
  onDuplicate,
  onDelete,
}: EditorPropertiesPanelProps) {
  if (!block) {
    return (
      <aside className="flex w-full shrink-0 flex-col items-center justify-center border-t border-white/10 bg-[#080C1F] p-6 text-center text-xs text-slate-400 lg:w-72 lg:border-t-0 lg:border-l">
        <Sliders className="h-6 w-6 text-slate-500" />
        <p className="mt-2 font-semibold text-slate-200">Properties Panel</p>
        <p className="mt-1 leading-relaxed">
          Click any element on the canvas or in Layers to customize content, colors, spacing, and sizing.
        </p>
      </aside>
    );
  }

  const p = block.props;
  const s = block.styles;

  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-white/10 bg-[#080C1F] lg:w-72 lg:border-t-0 lg:border-l">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#050816] px-4 py-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">Selected</p>
          <h3 className="text-xs font-bold text-white">{block.label}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate element"
            aria-label="Duplicate element"
            className="rounded border border-white/10 p-1.5 text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Delete element"
            aria-label="Delete element"
            className="rounded border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {/* Content fields tailored per block type */}
        <section className="space-y-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Content</p>

          {(block.type === 'heading' || block.type === 'text' || block.type === 'button') && (
            <label className="block space-y-1">
              <span className="text-slate-300">Text</span>
              <textarea
                rows={block.type === 'text' ? 3 : 2}
                value={String(p.text ?? '')}
                onChange={(e) => onUpdateProp('text', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          )}

          {block.type === 'button' && (
            <>
              <label className="block space-y-1">
                <span className="text-slate-300">Link URL</span>
                <input
                  type="text"
                  value={String(p.href ?? '')}
                  onChange={(e) => onUpdateProp('href', e.target.value)}
                  placeholder="/contact or https://..."
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Style</span>
                <select
                  value={String(p.variant ?? 'primary')}
                  onChange={(e) => onUpdateProp('variant', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="primary">Primary Filled</option>
                  <option value="outline">Outline</option>
                </select>
              </label>
            </>
          )}

          {block.type === 'hero' && (
            <>
              <label className="block space-y-1">
                <span className="text-slate-300">Eyebrow</span>
                <input
                  type="text"
                  value={String(p.eyebrow ?? '')}
                  onChange={(e) => onUpdateProp('eyebrow', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Headline</span>
                <textarea
                  rows={2}
                  value={String(p.heading ?? '')}
                  onChange={(e) => onUpdateProp('heading', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Subheading</span>
                <textarea
                  rows={3}
                  value={String(p.subheading ?? '')}
                  onChange={(e) => onUpdateProp('subheading', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-slate-300">CTA Label</span>
                  <input
                    type="text"
                    value={String(p.ctaLabel ?? '')}
                    onChange={(e) => onUpdateProp('ctaLabel', e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#050816] px-2 py-1.5 text-xs text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-300">CTA Link</span>
                  <input
                    type="text"
                    value={String(p.ctaHref ?? '')}
                    onChange={(e) => onUpdateProp('ctaHref', e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#050816] px-2 py-1.5 text-xs text-white"
                  />
                </label>
              </div>
            </>
          )}

          {(block.type === 'navigation' || block.type === 'footer') && (
            <label className="block space-y-1">
              <span className="text-slate-300">Brand Name</span>
              <input
                type="text"
                value={String(p.brand ?? '')}
                onChange={(e) => onUpdateProp('brand', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          )}

          {block.type === 'footer' && (
            <label className="block space-y-1">
              <span className="text-slate-300">Copyright Text</span>
              <input
                type="text"
                value={String(p.copyright ?? '')}
                onChange={(e) => onUpdateProp('copyright', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          )}

          {block.type === 'image' && (
            <>
              <label className="block space-y-1">
                <span className="text-slate-300">Image URL</span>
                <input
                  type="text"
                  value={String(p.src ?? '')}
                  onChange={(e) => onUpdateProp('src', e.target.value)}
                  placeholder="https://... or pick asset below"
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              {assets.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-slate-300">Choose Uploaded Asset</span>
                  <select
                    value={String(p.assetId ?? '')}
                    onChange={(e) => {
                      const found = assets.find((a) => a.id === e.target.value);
                      if (found) {
                        onUpdateProp('assetId', found.id);
                        onUpdateProp('src', found.url);
                        onUpdateProp('alt', found.originalName);
                      }
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="">Select asset...</option>
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.originalName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block space-y-1">
                <span className="text-slate-300">Alt Text</span>
                <input
                  type="text"
                  value={String(p.alt ?? '')}
                  onChange={(e) => onUpdateProp('alt', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Caption</span>
                <input
                  type="text"
                  value={String(p.caption ?? '')}
                  onChange={(e) => onUpdateProp('caption', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
            </>
          )}

          {block.type === 'video-embed' && (
            <>
              <label className="block space-y-1">
                <span className="text-slate-300">Title</span>
                <input
                  type="text"
                  value={String(p.title ?? '')}
                  onChange={(e) => onUpdateProp('title', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">YouTube / Vimeo URL</span>
                <input
                  type="text"
                  value={String(p.url ?? '')}
                  onChange={(e) => onUpdateProp('url', e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
            </>
          )}

          {block.type === 'spacer' && (
            <label className="block space-y-1">
              <span className="text-slate-300">Height ({Number(p.heightPx) || 48}px)</span>
              <input
                type="range"
                min={16}
                max={200}
                value={Number(p.heightPx) || 48}
                onChange={(e) => onUpdateProp('heightPx', Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
          )}

          {(block.type === 'feature-cards' || block.type === 'testimonials' || block.type === 'gallery' || block.type === 'contact-form' || block.type === 'social-links') && (
            <label className="block space-y-1">
              <span className="text-slate-300">Section Heading</span>
              <input
                type="text"
                value={String(p.heading ?? p.title ?? '')}
                onChange={(e) => onUpdateProp(block.type === 'gallery' ? 'title' : 'heading', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          )}

          {block.type === 'contact-form' && (
            <label className="block space-y-1">
              <span className="text-slate-300">Button Label</span>
              <input
                type="text"
                value={String(p.buttonLabel ?? 'Send Message')}
                onChange={(e) => onUpdateProp('buttonLabel', e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          )}

          {block.type === 'two-column' && (
            <>
              <label className="block space-y-1">
                <span className="text-slate-300">Left Title</span>
                <input
                  type="text"
                  value={String(p.leftTitle ?? '')}
                  onChange={(e) => onUpdateProp('leftTitle', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Right Title</span>
                <input
                  type="text"
                  value={String(p.rightTitle ?? '')}
                  onChange={(e) => onUpdateProp('rightTitle', e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                />
              </label>
            </>
          )}
        </section>

        {/* Layout & Styling */}
        <section className="space-y-3 border-t border-white/10 pt-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Layout &amp; Spacing</p>

          <div>
            <span className="mb-1 block text-slate-300">Alignment</span>
            <div className="grid grid-cols-3 gap-1">
              {(['left', 'center', 'right'] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => onUpdateStyle({ align })}
                  className={`rounded-lg border py-1.5 text-[11px] font-medium capitalize ${
                    (s.align ?? 'left') === align
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-white/10 bg-[#050816] text-slate-300'
                  }`}
                >
                  {align}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-300">Width ({s.widthPct ?? 100}%)</span>
            <input
              type="range"
              min={40}
              max={100}
              step={5}
              value={s.widthPct ?? 100}
              onChange={(e) => onUpdateStyle({ widthPct: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-slate-300">Vertical Padding ({s.paddingY ?? 24}px)</span>
            <input
              type="range"
              min={0}
              max={120}
              step={4}
              value={s.paddingY ?? 24}
              onChange={(e) => onUpdateStyle({ paddingY: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-slate-300">Top Margin</span>
              <input
                type="number"
                min={0}
                max={120}
                value={s.marginTop ?? 0}
                onChange={(e) => onUpdateStyle({ marginTop: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2 py-1 text-xs text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-300">Bottom Margin</span>
              <input
                type="number"
                min={0}
                max={120}
                value={s.marginBottom ?? 0}
                onChange={(e) => onUpdateStyle({ marginBottom: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full rounded-lg border border-white/15 bg-[#050816] px-2 py-1 text-xs text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-slate-300">Background</span>
              <input
                type="color"
                value={s.backgroundColor || '#0D1330'}
                onChange={(e) => onUpdateStyle({ backgroundColor: e.target.value })}
                className="h-8 w-full cursor-pointer rounded border border-white/15 bg-[#050816]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-300">Text Color</span>
              <input
                type="color"
                value={s.textColor || '#F8FAFC'}
                onChange={(e) => onUpdateStyle({ textColor: e.target.value })}
                className="h-8 w-full cursor-pointer rounded border border-white/15 bg-[#050816]"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => onUpdateStyle({ backgroundColor: undefined, textColor: undefined })}
            className="w-full rounded-lg border border-white/10 py-1.5 text-[11px] text-slate-300 hover:bg-white/5"
          >
            Reset Colors to Theme Default
          </button>

          {(block.type === 'heading' || block.type === 'text' || block.type === 'hero') && (
            <label className="block space-y-1">
              <span className="text-slate-300">Font Size ({s.fontSizePx ?? (block.type === 'hero' ? 44 : block.type === 'heading' ? 28 : 16)}px)</span>
              <input
                type="range"
                min={12}
                max={64}
                value={s.fontSizePx ?? (block.type === 'hero' ? 44 : block.type === 'heading' ? 28 : 16)}
                onChange={(e) => onUpdateStyle({ fontSizePx: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
          )}
        </section>
      </div>
    </aside>
  );
}
