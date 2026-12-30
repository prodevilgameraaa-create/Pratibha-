import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  SITE_BLOCK_CATALOG,
  SITE_THEMES,
  collectUsedAssetIds,
  sanitizeSlug,
  type SiteBlockType,
  type SiteDocument,
  type SiteThemeId,
} from '../../lib/siteEditorRules.ts';

export type EditorLeftTab = 'insert' | 'pages' | 'themes' | 'layers' | 'assets' | 'ai';

export interface ServerAssetItem {
  id: string;
  purpose: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

interface EditorLeftSidebarProps {
  activeTab: EditorLeftTab;
  onTabChange: (tab: EditorLeftTab) => void;
  doc: SiteDocument;
  activePageId: string;
  selectedBlockId: string | null;
  assets: ServerAssetItem[];
  uploadingAsset: boolean;
  aiBusy: boolean;
  aiError: string | null;
  aiLastSummary: string | null;
  onInsertBlock: (type: SiteBlockType) => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: (title: string) => void;
  onRenamePage: (pageId: string, title: string, slug: string) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onSetHomepage: (pageId: string) => void;
  onTogglePageNav: (pageId: string) => void;
  onMovePage: (pageId: string, dir: -1 | 1) => void;
  onSelectTheme: (themeId: SiteThemeId) => void;
  onSelectBlock: (blockId: string) => void;
  onMoveBlock: (index: number, dir: -1 | 1) => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onUploadAssetFile: (file: File) => void;
  onInsertAssetImage: (asset: ServerAssetItem) => void;
  onDeleteAsset: (assetId: string) => void;
  onRunAiAssist: (instruction: string) => void;
}

const LEFT_TABS: Array<{ id: EditorLeftTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'insert', label: 'Insert', icon: LayoutGrid },
  { id: 'pages', label: 'Pages', icon: FilePlus2 },
  { id: 'themes', label: 'Themes', icon: Palette },
  { id: 'layers', label: 'Layers', icon: Layers },
  { id: 'assets', label: 'Assets', icon: ImageIcon },
  { id: 'ai', label: 'AI', icon: Sparkles },
];

const AI_QUICK_PROMPTS = [
  'Create a bold hero section for a freelance designer',
  'Switch to the minimal theme and refine typography',
  'Add a Services page with feature cards',
  'Add a testimonials section and contact form',
];

export function EditorLeftSidebar(props: EditorLeftSidebarProps) {
  const [newPageTitle, setNewPageTitle] = useState('');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePage = props.doc.pages.find((p) => p.id === props.activePageId) ?? props.doc.pages[0];
  const usedAssetIds = collectUsedAssetIds(props.doc);

  const startEditPage = (pageId: string, title: string, slug: string) => {
    setEditingPageId(pageId);
    setEditTitle(title);
    setEditSlug(slug);
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-white/10 bg-[#080C1F] lg:w-72 lg:border-r lg:border-b-0">
      {/* Compact Icon Tabs */}
      <div className="grid grid-cols-6 border-b border-white/10 bg-[#050816]">
        {LEFT_TABS.map((t) => {
          const Icon = t.icon;
          const active = props.activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => props.onTabChange(t.id)}
              title={t.label}
              aria-label={t.label}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold transition-colors ${
                active
                  ? 'border-b-2 border-cyan-400 bg-[#0D1330] text-cyan-300'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Panel Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {props.activeTab === 'insert' && (
          <div className="space-y-3">
            <p className="text-[11px] text-slate-400">
              Drag any component onto the canvas or click to insert on <strong className="text-white">{activePage?.title}</strong>.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SITE_BLOCK_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-pratibha-block-type', item.type);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => props.onInsertBlock(item.type)}
                  className="flex flex-col items-start rounded-lg border border-white/10 bg-[#050816] p-2.5 text-left transition-colors hover:border-cyan-400/50 hover:bg-[#0D1330]"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                    {item.category}
                  </span>
                  <span className="mt-0.5 text-xs font-semibold text-white">{item.label}</span>
                  <span className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">{item.description}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {props.activeTab === 'pages' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPageTitle.trim()) return;
                props.onAddPage(newPageTitle.trim());
                setNewPageTitle('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                placeholder="New page name..."
                className="min-h-[36px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                aria-label="Add page"
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[#7C3AED] px-2.5 text-white hover:bg-[#6D28D9]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <div className="space-y-2">
              {props.doc.pages.map((page, idx) => {
                const isSelected = page.id === activePage?.id;
                const isEditing = editingPageId === page.id;
                return (
                  <div
                    key={page.id}
                    className={`rounded-lg border p-2.5 text-xs ${
                      isSelected
                        ? 'border-cyan-400/60 bg-[#0D1330]'
                        : 'border-white/10 bg-[#050816]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Page title"
                          className="w-full rounded border border-white/15 bg-[#050816] px-2 py-1 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={editSlug}
                          onChange={(e) => setEditSlug(sanitizeSlug(e.target.value, 'page'))}
                          placeholder="url-slug"
                          className="w-full rounded border border-white/15 bg-[#050816] px-2 py-1 font-mono-num text-[11px] text-cyan-300"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              props.onRenamePage(page.id, editTitle.trim() || page.title, editSlug || page.slug);
                              setEditingPageId(null);
                            }}
                            className="flex-1 rounded bg-[#7C3AED] py-1 text-[11px] font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPageId(null)}
                            className="rounded border border-white/15 px-2.5 py-1 text-[11px] text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => props.onSelectPage(page.id)}
                            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                          >
                            {page.isHome && <Home className="h-3.5 w-3.5 shrink-0 text-cyan-300" />}
                            <span className="truncate font-semibold text-white">{page.title}</span>
                          </button>
                          <span className="truncate font-mono-num text-[10px] text-slate-400">
                            /{page.isHome ? '' : page.slug}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditPage(page.id, page.title, page.slug)}
                            className="rounded border border-white/10 px-2 py-0.5 text-[10px] text-slate-300 hover:text-white"
                          >
                            Rename
                          </button>
                          {!page.isHome && (
                            <button
                              type="button"
                              onClick={() => props.onSetHomepage(page.id)}
                              className="rounded border border-white/10 px-2 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-400/50"
                            >
                              Set Home
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => props.onTogglePageNav(page.id)}
                            title={page.showInNav ? 'Hide from navigation' : 'Show in navigation'}
                            className="rounded border border-white/10 p-1 text-slate-300 hover:text-white"
                          >
                            {page.showInNav ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => props.onMovePage(page.id, -1)}
                            title="Move page up"
                            className="rounded border border-white/10 p-1 text-slate-300 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === props.doc.pages.length - 1}
                            onClick={() => props.onMovePage(page.id, 1)}
                            title="Move page down"
                            className="rounded border border-white/10 p-1 text-slate-300 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onDuplicatePage(page.id)}
                            title="Duplicate page"
                            className="rounded border border-white/10 p-1 text-slate-300 hover:text-white"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          {props.doc.pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => props.onDeletePage(page.id)}
                              title="Delete page"
                              className="rounded border border-rose-500/30 p-1 text-rose-300 hover:bg-rose-500/15"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {props.activeTab === 'themes' && (
          <div className="space-y-2.5">
            <p className="text-[11px] text-slate-400">Apply a visual theme across every page instantly.</p>
            {Object.values(SITE_THEMES).map((theme) => {
              const active = props.doc.themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => props.onSelectTheme(theme.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-cyan-400/70 bg-[#0D1330]'
                      : 'border-white/10 bg-[#050816] hover:border-white/25'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-white">{theme.label}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{theme.description}</p>
                  </div>
                  <div className="ml-2 flex shrink-0 -space-x-1">
                    {theme.swatch.map((hex, i) => (
                      <span
                        key={i}
                        className="h-5 w-5 rounded-full border border-white/25"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {props.activeTab === 'layers' && (
          <div className="space-y-2">
            <p className="text-[11px] text-slate-400">
              {activePage?.blocks.length ?? 0} section{activePage?.blocks.length === 1 ? '' : 's'} on <strong className="text-white">{activePage?.title}</strong>
            </p>
            {activePage?.blocks.map((block, idx) => {
              const selected = props.selectedBlockId === block.id;
              return (
                <div
                  key={block.id}
                  className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs ${
                    selected
                      ? 'border-cyan-400/60 bg-[#0D1330] text-white'
                      : 'border-white/10 bg-[#050816] text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => props.onSelectBlock(block.id)}
                    className="min-w-0 flex-1 truncate text-left font-medium"
                  >
                    {block.label}
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => props.onMoveBlock(idx, -1)}
                      aria-label={`Move ${block.label} up`}
                      className="rounded p-1 hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activePage.blocks.length - 1}
                      onClick={() => props.onMoveBlock(idx, 1)}
                      aria-label={`Move ${block.label} down`}
                      className="rounded p-1 hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onDuplicateBlock(block.id)}
                      aria-label={`Duplicate ${block.label}`}
                      className="rounded p-1 hover:bg-white/10"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onDeleteBlock(block.id)}
                      aria-label={`Delete ${block.label}`}
                      className="rounded p-1 text-rose-300 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {props.activeTab === 'assets' && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) props.onUploadAssetFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={props.uploadingAsset}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-3 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {props.uploadingAsset ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>{props.uploadingAsset ? 'Uploading...' : 'Upload Image (Max 5 MB)'}</span>
            </button>
            <p className="text-[10px] text-slate-400">
              Stored persistently on the server (PNG, JPEG, WebP, GIF). Click an asset to insert or apply to the selected image block.
            </p>
            {props.assets.length === 0 ? (
              <p className="rounded-lg border border-dashed border-white/15 p-5 text-center text-[11px] text-slate-400">
                No uploaded assets yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {props.assets.map((asset) => {
                  const inUse = usedAssetIds.has(asset.id);
                  return (
                    <div key={asset.id} className="overflow-hidden rounded-lg border border-white/10 bg-[#050816]">
                      <button
                        type="button"
                        onClick={() => props.onInsertAssetImage(asset)}
                        className="block w-full text-left"
                      >
                        <img
                          src={asset.url}
                          alt={asset.originalName}
                          loading="lazy"
                          className="h-20 w-full object-cover"
                        />
                        <p className="truncate px-2 py-1 text-[10px] font-medium text-white">
                          {asset.originalName}
                        </p>
                      </button>
                      <div className="flex items-center justify-between border-t border-white/10 px-2 py-1 text-[10px] text-slate-400">
                        <span>{inUse ? 'In use' : 'Unused'}</span>
                        <button
                          type="button"
                          disabled={inUse}
                          title={inUse ? 'Remove from pages before deleting' : 'Delete unused asset'}
                          onClick={() => props.onDeleteAsset(asset.id)}
                          className="text-rose-300 hover:text-rose-200 disabled:opacity-30"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {props.activeTab === 'ai' && (
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-slate-300">
              Ask Gemini to update your structured website document (add sections, create pages, change themes, or improve typography). Every change supports Undo.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!aiPrompt.trim() || props.aiBusy) return;
                props.onRunAiAssist(aiPrompt.trim());
              }}
              className="space-y-2"
            >
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Add a Services page with feature cards and switch to Minimal theme"
                className="w-full rounded-lg border border-white/15 bg-[#050816] p-2.5 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={props.aiBusy || aiPrompt.trim().length < 4}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {props.aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{props.aiBusy ? 'Applying Changes...' : 'Apply With AI'}</span>
              </button>
            </form>

            {props.aiError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-[11px] text-rose-200">
                {props.aiError}
              </div>
            )}
            {props.aiLastSummary && !props.aiError && (
              <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-200">
                {props.aiLastSummary}
              </div>
            )}

            <div className="space-y-1.5 pt-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Quick Prompts</p>
              {AI_QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setAiPrompt(q)}
                  className="block w-full rounded-lg border border-white/10 bg-[#050816] px-2.5 py-2 text-left text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
