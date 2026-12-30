import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  History,
  Loader2,
  Monitor,
  Plus,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  EditorLeftSidebar,
  type EditorLeftTab,
  type ServerAssetItem,
} from '../components/web-editor/EditorLeftSidebar.tsx';
import { EditorPropertiesPanel } from '../components/web-editor/EditorPropertiesPanel.tsx';
import { SiteBlockRenderer } from '../components/web-editor/SiteBlockRenderer.tsx';
import {
  SITE_THEMES,
  addSitePage,
  createDefaultSiteDocument,
  createSiteBlock,
  deleteBlock,
  deleteSitePage,
  duplicateBlock,
  duplicateSitePage,
  ensureUniquePageSlug,
  insertBlockAt,
  normalizeSiteDocument,
  reorderBlock,
  sanitizeSlug,
  setHomepage,
  type SiteBlockStyles,
  type SiteBlockType,
  type SiteDocument,
  type SiteThemeId,
  type SiteViewportMode,
} from '../lib/siteEditorRules.ts';

interface ProjectVersionEntry {
  id: string;
  label: string;
  savedAt: string;
  document: SiteDocument;
}

interface EditorProjectRecord {
  id: string;
  title: string;
  slug: string;
  publishedSlug: string | null;
  status: 'draft' | 'published';
  document: SiteDocument;
  versions: ProjectVersionEntry[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export default function WebEditorPage() {
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<EditorProjectRecord[]>([]);
  const [project, setProject] = useState<EditorProjectRecord | null>(null);
  const [doc, setDoc] = useState<SiteDocument>(() => createDefaultSiteDocument('My PRATIBHA Site'));
  const [undoStack, setUndoStack] = useState<SiteDocument[]>([]);
  const [redoStack, setRedoStack] = useState<SiteDocument[]>([]);

  const [leftTab, setLeftTab] = useState<EditorLeftTab>('insert');
  const [activePageId, setActivePageId] = useState<string>('');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<SiteViewportMode>('desktop');
  const [previewMode, setPreviewMode] = useState(false);

  const [assets, setAssets] = useState<ServerAssetItem[]>([]);
  const [uploadingAsset, setUploadingAsset] = useState(false);

  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLastSummary, setAiLastSummary] = useState<string | null>(null);

  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishSlugInput, setPublishSlugInput] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [hostingNotice, setHostingNotice] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);

  const [dragBlockIdx, setDragBlockIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);

  const autosaveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const loadAssets = useCallback(async () => {
    try {
      const res = await fetch('/api/assets?purpose=website-image', { credentials: 'include' });
      const json = (await res.json()) as { ok?: boolean; assets?: ServerAssetItem[] };
      if (json.ok && Array.isArray(json.assets) && mountedRef.current) {
        setAssets(json.assets);
      }
    } catch {
      // Keep existing assets list
    }
  }, []);

  const activateProject = useCallback((p: EditorProjectRecord) => {
    const normalized = normalizeSiteDocument(p.document, p.title);
    setProject(p);
    setDoc(normalized);
    setPublishSlugInput(p.publishedSlug || p.slug);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedBlockId(null);
    setSaveState('saved');
    const home = normalized.pages.find((pg) => pg.isHome) ?? normalized.pages[0];
    setActivePageId(home?.id ?? '');
  }, []);

  const createNewProject = useCallback(async (title = 'My PRATIBHA Site') => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/web-editor/projects', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      const json = (await res.json()) as { ok?: boolean; project?: EditorProjectRecord; error?: string };
      if (!res.ok || !json.ok || !json.project) {
        throw new Error(json.error || 'Unable to create website project.');
      }
      setProjects((prev) => [json.project!, ...prev]);
      activateProject(json.project);
      setStatusMsg(`Created "${json.project.title}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create project.');
    }
  }, [activateProject]);

  useEffect(() => {
    mountedRef.current = true;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/web-editor/projects', { credentials: 'include' });
        const json = (await res.json()) as {
          ok?: boolean;
          projects?: EditorProjectRecord[];
          hostingNotice?: string;
        };
        if (!mountedRef.current) return;
        if (json.hostingNotice) setHostingNotice(json.hostingNotice);
        const list = json.projects ?? [];
        setProjects(list);
        if (list.length > 0) {
          activateProject(list[0]);
        } else {
          await createNewProject('My PRATIBHA Site');
        }
        await loadAssets();
      } catch {
        if (mountedRef.current) setErrorMsg('Unable to load your Web Editor projects.');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    })();
    return () => {
      mountedRef.current = false;
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [activateProject, createNewProject, loadAssets]);

  const persistSave = useCallback(
    async (docToSave: SiteDocument, snapshotLabel?: string) => {
      if (!project) return;
      setSaveState('saving');
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/web-editor/projects/${encodeURIComponent(project.id)}`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: docToSave.siteName,
            document: docToSave,
            saveSnapshotLabel: snapshotLabel,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; project?: EditorProjectRecord; error?: string };
        if (!res.ok || !json.ok || !json.project) {
          throw new Error(json.error || 'Failed to save website.');
        }
        if (!mountedRef.current) return;
        setProject(json.project);
        setProjects((prev) => prev.map((p) => (p.id === json.project!.id ? json.project! : p)));
        setSaveState('saved');
        if (snapshotLabel) setStatusMsg(`Saved snapshot: ${snapshotLabel}`);
      } catch (err) {
        if (!mountedRef.current) return;
        setSaveState('error');
        setErrorMsg(err instanceof Error ? err.message : 'Autosave failed.');
      }
    },
    [project],
  );

  // Push undoable document update and schedule debounced autosave
  const commitDoc = useCallback(
    (updater: (prev: SiteDocument) => SiteDocument, opts?: { skipHistory?: boolean }) => {
      setDoc((prev) => {
        const next = updater(prev);
        if (!opts?.skipHistory) {
          setUndoStack((u) => [...u.slice(-29), prev]);
          setRedoStack([]);
        }
        setSaveState('dirty');
        if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = window.setTimeout(() => {
          void persistSave(next);
        }, 1200);
        return next;
      });
    },
    [persistSave],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;
      const previous = prevUndo[prevUndo.length - 1];
      setRedoStack((r) => [...r, doc]);
      setDoc(previous);
      setSaveState('dirty');
      return prevUndo.slice(0, -1);
    });
  }, [doc]);

  const handleRedo = useCallback(() => {
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;
      const next = prevRedo[prevRedo.length - 1];
      setUndoStack((u) => [...u, doc]);
      setDoc(next);
      setSaveState('dirty');
      return prevRedo.slice(0, -1);
    });
  }, [doc]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persistSave(doc, `Manual Save ${new Date().toLocaleTimeString()}`);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, handleRedo, handleUndo, persistSave]);

  const activePage =
    doc.pages.find((p) => p.id === activePageId) ??
    doc.pages.find((p) => p.isHome) ??
    doc.pages[0];
  const selectedBlock = activePage?.blocks.find((b) => b.id === selectedBlockId) ?? null;
  const theme = SITE_THEMES[doc.themeId] ?? SITE_THEMES.modern;

  const handleInsertBlock = (type: SiteBlockType, atIndex?: number) => {
    const newBlock = createSiteBlock(type);
    commitDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== activePage.id) return p;
        const insertIdx =
          typeof atIndex === 'number'
            ? atIndex
            : p.blocks.findIndex((b) => b.type === 'footer') >= 0
              ? p.blocks.findIndex((b) => b.type === 'footer')
              : p.blocks.length;
        return { ...p, blocks: insertBlockAt(p.blocks, newBlock, insertIdx) };
      }),
    }));
    setSelectedBlockId(newBlock.id);
  };

  const handleUpdateBlockProp = (blockId: string, key: string, value: unknown) => {
    commitDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === activePage.id
          ? {
              ...p,
              blocks: p.blocks.map((b) =>
                b.id === blockId ? { ...b, props: { ...b.props, [key]: value } } : b,
              ),
            }
          : p,
      ),
    }));
  };

  const handleUpdateBlockStyle = (blockId: string, patch: Partial<SiteBlockStyles>) => {
    commitDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === activePage.id
          ? {
              ...p,
              blocks: p.blocks.map((b) =>
                b.id === blockId ? { ...b, styles: { ...b.styles, ...patch } } : b,
              ),
            }
          : p,
      ),
    }));
  };

  const handleMoveBlock = (index: number, dir: -1 | 1) => {
    commitDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === activePage.id
          ? { ...p, blocks: reorderBlock(p.blocks, index, index + dir) }
          : p,
      ),
    }));
  };

  const handleDuplicateBlock = (blockId: string) => {
    let createdId: string | null = null;
    commitDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== activePage.id) return p;
        const dup = duplicateBlock(p.blocks, blockId);
        createdId = dup.newBlockId;
        return { ...p, blocks: dup.blocks };
      }),
    }));
    if (createdId) setSelectedBlockId(createdId);
  };

  const handleDeleteBlock = (blockId: string) => {
    commitDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === activePage.id ? { ...p, blocks: deleteBlock(p.blocks, blockId) } : p,
      ),
    }));
    if (selectedBlockId === blockId) setSelectedBlockId(null);
  };

  const handleUploadAssetFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image exceeds the 5 MB upload limit.');
      return;
    }
    setUploadingAsset(true);
    setErrorMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/assets/upload', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          fileName: file.name,
          purpose: 'website-image',
        }),
      });
      const json = (await res.json()) as { ok?: boolean; asset?: ServerAssetItem; error?: string };
      if (!res.ok || !json.ok || !json.asset) {
        throw new Error(json.error || 'Image upload failed.');
      }
      setAssets((prev) => [json.asset!, ...prev]);
      setStatusMsg(`Uploaded "${json.asset.originalName}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleInsertAssetImage = (asset: ServerAssetItem) => {
    if (selectedBlock?.type === 'image') {
      handleUpdateBlockProp(selectedBlock.id, 'src', asset.url);
      handleUpdateBlockProp(selectedBlock.id, 'assetId', asset.id);
      handleUpdateBlockProp(selectedBlock.id, 'alt', asset.originalName);
      setStatusMsg(`Updated image block with "${asset.originalName}"`);
      return;
    }
    const newBlock = createSiteBlock('image', {
      props: {
        src: asset.url,
        assetId: asset.id,
        alt: asset.originalName,
        caption: asset.originalName,
      },
    });
    commitDoc((prev) => ({
      ...prev,
      assets: prev.assets.some((a) => a.id === asset.id)
        ? prev.assets
        : [...prev.assets, { id: asset.id, url: asset.url, name: asset.originalName, mimeType: asset.mimeType, sizeBytes: asset.sizeBytes }],
      pages: prev.pages.map((p) =>
        p.id === activePage.id
          ? { ...p, blocks: insertBlockAt(p.blocks, newBlock, Math.max(0, p.blocks.length - 1)) }
          : p,
      ),
    }));
    setSelectedBlockId(newBlock.id);
  };

  const handleDeleteAsset = async (assetId: string) => {
    try {
      const res = await fetch(`/api/assets/${encodeURIComponent(assetId)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Unable to delete asset.');
      }
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      setStatusMsg('Deleted unused asset.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete asset.');
    }
  };

  const handleRunAiAssist = async (instruction: string) => {
    setAiBusy(true);
    setAiError(null);
    setAiLastSummary(null);
    try {
      const res = await fetch('/api/web-editor/ai-assist', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction,
          activePageId: activePage.id,
          document: doc,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        document?: SiteDocument;
        activePageId?: string;
        explanation?: string;
        appliedSummary?: string[];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.document) {
        throw new Error(json.error || 'AI Website Assistant could not process that request.');
      }
      commitDoc(() => json.document!);
      if (json.activePageId) setActivePageId(json.activePageId);
      setAiLastSummary(
        json.explanation || (json.appliedSummary?.join(' · ') ?? 'Applied AI updates.'),
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!project) return;
    setPublishing(true);
    setErrorMsg(null);
    try {
      const cleanSlug = sanitizeSlug(publishSlugInput || project.slug, project.slug);
      const res = await fetch(`/api/web-editor/projects/${encodeURIComponent(project.id)}/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: cleanSlug, document: doc }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        project?: EditorProjectRecord;
        publishedPath?: string;
        customDomainNotice?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.project) {
        throw new Error(json.error || 'Publishing failed.');
      }
      setProject(json.project);
      setProjects((prev) => prev.map((p) => (p.id === json.project!.id ? json.project! : p)));
      setPublishSlugInput(json.project.publishedSlug || cleanSlug);
      setSaveState('saved');
      setHostingNotice(json.customDomainNotice || hostingNotice);
      setStatusMsg(`Published live at ${json.publishedPath}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish site.');
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!project) return;
    setPublishing(true);
    try {
      const res = await fetch(`/api/web-editor/projects/${encodeURIComponent(project.id)}/unpublish`, {
        method: 'POST',
        credentials: 'include',
      });
      const json = (await res.json()) as { ok?: boolean; project?: EditorProjectRecord; error?: string };
      if (json.ok && json.project) {
        setProject(json.project);
        setProjects((prev) => prev.map((p) => (p.id === json.project!.id ? json.project! : p)));
        setStatusMsg('Site moved back to draft.');
      }
    } finally {
      setPublishing(false);
    }
  };

  const canvasMaxWidth =
    viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-[#050816] text-sm text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
        <span>Loading PRATIBHA Web Editor...</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#050816] text-[#F8FAFC]">
      {/* Top Toolbar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#050816]/95 px-3 py-2.5 backdrop-blur-sm sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/dashboard"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-2.5 text-xs text-slate-300 hover:text-white"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          <select
            aria-label="Switch website project"
            value={project?.id || ''}
            onChange={(e) => {
              const found = projects.find((p) => p.id === e.target.value);
              if (found) activateProject(found);
            }}
            className="min-h-[34px] max-w-[160px] rounded-lg border border-white/15 bg-[#080C1F] px-2 text-xs font-semibold text-white"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void createNewProject(`Site ${projects.length + 1}`)}
            title="New website project"
            aria-label="New website project"
            className="inline-flex min-h-[34px] items-center rounded-lg border border-white/15 px-2 text-slate-300 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <input
            aria-label="Website name"
            type="text"
            value={doc.siteName}
            onChange={(e) => commitDoc((prev) => ({ ...prev, siteName: e.target.value.slice(0, 80) }))}
            className="hidden min-h-[34px] w-40 rounded-lg border border-transparent bg-transparent px-2 text-xs font-bold text-white hover:border-white/15 focus:border-cyan-400 md:block"
          />
        </div>

        {/* Center Responsive Viewport Switcher */}
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#080C1F] p-0.5">
          {([
            { id: 'desktop' as const, icon: Monitor, label: 'Desktop preview' },
            { id: 'tablet' as const, icon: Tablet, label: 'Tablet preview' },
            { id: 'mobile' as const, icon: Smartphone, label: 'Mobile preview' },
          ]).map((vp) => {
            const Icon = vp.icon;
            const active = viewport === vp.id;
            return (
              <button
                key={vp.id}
                type="button"
                aria-label={vp.label}
                title={vp.label}
                onClick={() => setViewport(vp.id)}
                className={`rounded-md p-1.5 transition-colors ${
                  active ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-white disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-white disabled:opacity-30"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowVersions(true)}
            aria-label="Version history"
            title="Version history"
            className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-white"
          >
            <History className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void persistSave(doc, `Manual Save ${new Date().toLocaleTimeString()}`)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50"
          >
            {saveState === 'saving' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
            ) : saveState === 'saved' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {saveState === 'saving' ? 'Saving...' : saveState === 'dirty' ? 'Save' : 'Saved'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPreviewMode((p) => !p);
              setSelectedBlockId(null);
            }}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${
              previewMode
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                : 'border-white/15 text-slate-200 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{previewMode ? 'Edit' : 'Preview'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPublishModal(true)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3.5 text-xs font-semibold text-white"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{project?.status === 'published' ? 'Update Live' : 'Publish'}</span>
          </button>
        </div>
      </header>

      {(errorMsg || statusMsg) && (
        <div
          role={errorMsg ? 'alert' : 'status'}
          className={`flex items-center justify-between border-b px-4 py-1.5 text-[11px] ${
            errorMsg
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              : 'border-cyan-400/25 bg-cyan-500/10 text-cyan-100'
          }`}
        >
          <span>{errorMsg || statusMsg}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Pane Google Sites-style Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {!previewMode && (
          <EditorLeftSidebar
            activeTab={leftTab}
            onTabChange={setLeftTab}
            doc={doc}
            activePageId={activePage?.id || ''}
            selectedBlockId={selectedBlockId}
            assets={assets}
            uploadingAsset={uploadingAsset}
            aiBusy={aiBusy}
            aiError={aiError}
            aiLastSummary={aiLastSummary}
            onInsertBlock={(type) => handleInsertBlock(type)}
            onSelectPage={(pid) => {
              setActivePageId(pid);
              setSelectedBlockId(null);
            }}
            onAddPage={(title) => {
              const added = addSitePage(doc, title);
              commitDoc(() => added.doc);
              setActivePageId(added.pageId);
              setSelectedBlockId(null);
            }}
            onRenamePage={(pid, title, slug) => {
              commitDoc((prev) => {
                const unique = ensureUniquePageSlug(prev.pages, slug, pid);
                return {
                  ...prev,
                  pages: prev.pages.map((p) => (p.id === pid ? { ...p, title, slug: unique } : p)),
                };
              });
            }}
            onDuplicatePage={(pid) => {
              const dup = duplicateSitePage(doc, pid);
              if (dup.pageId) {
                commitDoc(() => dup.doc);
                setActivePageId(dup.pageId);
              }
            }}
            onDeletePage={(pid) => {
              const nextDoc = deleteSitePage(doc, pid);
              commitDoc(() => nextDoc);
              if (activePageId === pid) {
                setActivePageId(nextDoc.pages[0]?.id || '');
                setSelectedBlockId(null);
              }
            }}
            onSetHomepage={(pid) => commitDoc((prev) => setHomepage(prev, pid))}
            onTogglePageNav={(pid) =>
              commitDoc((prev) => ({
                ...prev,
                pages: prev.pages.map((p) =>
                  p.id === pid ? { ...p, showInNav: !p.showInNav } : p,
                ),
              }))
            }
            onMovePage={(pid, dir) =>
              commitDoc((prev) => {
                const idx = prev.pages.findIndex((p) => p.id === pid);
                const to = idx + dir;
                if (idx < 0 || to < 0 || to >= prev.pages.length) return prev;
                const next = [...prev.pages];
                const [moved] = next.splice(idx, 1);
                next.splice(to, 0, moved);
                return { ...prev, pages: next };
              })
            }
            onSelectTheme={(themeId: SiteThemeId) => commitDoc((prev) => ({ ...prev, themeId }))}
            onSelectBlock={(bid) => setSelectedBlockId(bid)}
            onMoveBlock={handleMoveBlock}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
            onUploadAssetFile={(file) => void handleUploadAssetFile(file)}
            onInsertAssetImage={handleInsertAssetImage}
            onDeleteAsset={(aid) => void handleDeleteAsset(aid)}
            onRunAiAssist={(instruction) => void handleRunAiAssist(instruction)}
          />
        )}

        {/* Center Live Canvas */}
        <main
          className="flex-1 overflow-auto bg-[#030510] p-3 sm:p-6"
          onClick={() => {
            if (!previewMode) setSelectedBlockId(null);
          }}
        >
          <div
            data-testid="web-editor-canvas"
            className="mx-auto min-h-[70vh] overflow-hidden rounded-xl border border-white/15 shadow-2xl transition-all duration-200"
            style={{
              maxWidth: canvasMaxWidth,
              backgroundColor: theme.pageBg,
              color: theme.textPrimary,
            }}
            onDragOver={(e) => {
              if (!previewMode) e.preventDefault();
            }}
            onDrop={(e) => {
              if (previewMode) return;
              const blockType = e.dataTransfer.getData('application/x-pratibha-block-type') as SiteBlockType;
              if (blockType) {
                e.preventDefault();
                handleInsertBlock(blockType);
              }
            }}
          >
            {activePage?.blocks.length === 0 ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center p-8 text-center text-xs opacity-70">
                <p>This page is empty. Drag or click any component from Insert to start building.</p>
              </div>
            ) : (
              activePage?.blocks.map((block, idx) => {
                const isSelected = !previewMode && selectedBlockId === block.id;
                const isDropTarget = !previewMode && dropTargetIdx === idx;
                return (
                  <div
                    key={block.id}
                    draggable={!previewMode}
                    onDragStart={(e) => {
                      if (previewMode) return;
                      e.stopPropagation();
                      setDragBlockIdx(idx);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (previewMode) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDropTargetIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dropTargetIdx === idx) setDropTargetIdx(null);
                    }}
                    onDrop={(e) => {
                      if (previewMode) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const newBlockType = e.dataTransfer.getData('application/x-pratibha-block-type') as SiteBlockType;
                      if (newBlockType) {
                        handleInsertBlock(newBlockType, idx);
                      } else if (dragBlockIdx !== null && dragBlockIdx !== idx) {
                        commitDoc((prev) => ({
                          ...prev,
                          pages: prev.pages.map((p) =>
                            p.id === activePage.id
                              ? { ...p, blocks: reorderBlock(p.blocks, dragBlockIdx, idx) }
                              : p,
                          ),
                        }));
                      }
                      setDragBlockIdx(null);
                      setDropTargetIdx(null);
                    }}
                    onClick={(e) => {
                      if (previewMode) return;
                      e.stopPropagation();
                      setSelectedBlockId(block.id);
                    }}
                    className={`group relative transition-all ${
                      !previewMode
                        ? isSelected
                          ? 'ring-2 ring-inset ring-cyan-400'
                          : 'hover:ring-1 hover:ring-inset hover:ring-violet-400/60'
                        : ''
                    } ${isDropTarget ? 'border-t-2 border-cyan-400' : ''}`}
                  >
                    {!previewMode && (
                      <div
                        className={`absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded-md border border-white/15 bg-[#050816]/90 px-1 py-0.5 text-[10px] text-slate-200 shadow-lg ${
                          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <span className="px-1 font-semibold text-cyan-300">{block.label}</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveBlock(idx, -1);
                          }}
                          aria-label={`Move ${block.label} up`}
                          className="rounded p-0.5 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activePage.blocks.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveBlock(idx, 1);
                          }}
                          aria-label={`Move ${block.label} down`}
                          className="rounded p-0.5 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateBlock(block.id);
                          }}
                          aria-label={`Duplicate ${block.label}`}
                          className="rounded p-0.5 hover:bg-white/10"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBlock(block.id);
                          }}
                          aria-label={`Delete ${block.label}`}
                          className="rounded p-0.5 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <SiteBlockRenderer
                      block={block}
                      theme={theme}
                      pages={doc.pages}
                      activePageId={activePage.id}
                      viewport={viewport}
                      editable={!previewMode}
                      onUpdateProp={(k, v) => handleUpdateBlockProp(block.id, k, v)}
                      onNavigatePage={(href) => {
                        const clean = href.replace(/^\//, '').split('#')[0];
                        const target = !clean
                          ? doc.pages.find((p) => p.isHome) ?? doc.pages[0]
                          : doc.pages.find((p) => p.slug === clean);
                        if (target) {
                          setActivePageId(target.id);
                          setSelectedBlockId(null);
                        }
                      }}
                    />
                  </div>
                );
              })
            )}
          </div>
        </main>

        {!previewMode && (
          <EditorPropertiesPanel
            block={selectedBlock}
            assets={assets}
            onUpdateProp={(k, v) => {
              if (selectedBlock) handleUpdateBlockProp(selectedBlock.id, k, v);
            }}
            onUpdateStyle={(patch) => {
              if (selectedBlock) handleUpdateBlockStyle(selectedBlock.id, patch);
            }}
            onDuplicate={() => {
              if (selectedBlock) handleDuplicateBlock(selectedBlock.id);
            }}
            onDelete={() => {
              if (selectedBlock) handleDeleteBlock(selectedBlock.id);
            }}
          />
        )}
      </div>

      {/* Publish Modal */}
      {showPublishModal && project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#080C1F] p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Publish Website</h2>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                aria-label="Close publish dialog"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Publish your structured JSON website document live on this PRATIBHA host. Visitors can open it immediately at the real URL below.
            </p>
            <label className="mt-4 block space-y-1 text-xs">
              <span className="text-slate-300">Public Site Path</span>
              <div className="flex items-center rounded-lg border border-white/15 bg-[#050816] px-3">
                <span className="text-slate-400">/sites/</span>
                <input
                  type="text"
                  value={publishSlugInput}
                  onChange={(e) => setPublishSlugInput(sanitizeSlug(e.target.value, 'my-site'))}
                  className="min-h-[40px] flex-1 bg-transparent text-xs font-mono-num text-cyan-300 focus:outline-none"
                />
              </div>
            </label>

            {hostingNotice && (
              <p className="mt-3 rounded-lg border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] leading-relaxed text-amber-100">
                {hostingNotice}
              </p>
            )}

            {project.status === 'published' && project.publishedSlug && (
              <a
                href={`/sites/${project.publishedSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:underline"
              >
                <span>Open live site: /sites/{project.publishedSlug}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
              >
                {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                <span>{project.status === 'published' ? 'Update Published Site' : 'Publish Now'}</span>
              </button>
              {project.status === 'published' && (
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleUnpublish()}
                  className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs text-slate-300 hover:text-white"
                >
                  Unpublish
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Version History Drawer */}
      {showVersions && project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#080C1F] p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Saved Versions</h2>
              <button
                type="button"
                onClick={() => setShowVersions(false)}
                aria-label="Close versions dialog"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
              {project.versions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No manual snapshots yet. Click Save (or press Ctrl+S) to create a restore point.
                </p>
              ) : (
                project.versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#050816] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{ver.label}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(ver.savedAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        commitDoc(() => normalizeSiteDocument(ver.document, project.title));
                        setShowVersions(false);
                        setStatusMsg(`Restored "${ver.label}"`);
                      }}
                      className="rounded border border-cyan-400/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/15"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
