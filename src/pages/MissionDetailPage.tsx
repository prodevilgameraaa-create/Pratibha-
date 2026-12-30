import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCode2,
  FileImage,
  History,
  Loader2,
  RotateCcw,
  Send,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import { EkagraFocusTimer } from '../components/EkagraFocusTimer.tsx';
import { MissionAiAssistants } from '../components/MissionAiAssistants.tsx';
import { AppShell } from '../components/layout/AppShell.tsx';
import { CelebrationBurst } from '../components/ui/CelebrationBurst.tsx';
import { NeuralCoreIndicator } from '../components/ui/NeuralCoreIndicator.tsx';
import { getMissionById, getMissionsBySkill, SKILLS } from '../data/skills.ts';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { computeMissionStatus, isMissionUnlocked } from '../lib/missionRules.ts';
import { requestProofEvaluation } from '../services/aiClient.ts';
import { getAsset, saveAsset } from '../services/indexedDb.ts';
import { optimizeSubmissionImage } from '../utils/imageOptimizer.ts';

export default function MissionDetailPage() {
  const { missionId } = useParams<{ missionId: string }>();
  const navigate = useNavigate();
  const { state, saveDraft, recordSubmission } = usePratibhaStore();

  const mission = missionId ? getMissionById(missionId) : undefined;
  const skillMissions = useMemo(
    () => (mission ? getMissionsBySkill(mission.skillId) : []),
    [mission],
  );

  const [focusOpen, setFocusOpen] = useState(false);
  const [textContent, setTextContent] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMeta, setImageMeta] = useState<{
    assetId: string;
    fileName: string;
    mimeType: string;
  } | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [projectDescription, setProjectDescription] = useState('');
  const [supportingFile, setSupportingFile] = useState<{ name: string; content: string } | null>(
    null,
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastCheckMs, setLastCheckMs] = useState<number | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [historicalAssetUrl, setHistoricalAssetUrl] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const missionSubmissions = useMemo(
    () =>
      mission
        ? state.submissions
            .filter((s) => s.missionId === mission.id)
            .sort((a, b) => b.version - a.version)
        : [],
    [mission, state.submissions],
  );

  const activeSubmission = useMemo(() => {
    if (missionSubmissions.length === 0) return undefined;
    if (selectedVersion !== null) {
      return missionSubmissions.find((s) => s.version === selectedVersion) ?? missionSubmissions[0];
    }
    return missionSubmissions[0];
  }, [missionSubmissions, selectedVersion]);

  // Recover saved draft (text + IndexedDB image) on mission change or page reload
  useEffect(() => {
    if (!mission) return;
    let cancelled = false;
    const draft = state.drafts[mission.id];
    setTextContent(draft?.textContent ?? '');
    setLastSavedAt(draft?.updatedAt ?? null);
    setSelectedVersion(null);
    setSubmitError(null);

    if (draft?.assetId) {
      setImageMeta({
        assetId: draft.assetId,
        fileName: draft.fileName ?? 'draft-image.png',
        mimeType: draft.mimeType ?? 'image/png',
      });
      getAsset(draft.assetId).then((asset) => {
        if (!cancelled && asset) {
          setImageDataUrl(asset.dataUrl);
        }
      });
    } else {
      setImageMeta(null);
      setImageDataUrl(null);
    }

    return () => {
      cancelled = true;
    };
  }, [mission?.id]);

  // Load image preview for historical version inspection
  useEffect(() => {
    let cancelled = false;
    if (activeSubmission?.submissionType === 'image' && activeSubmission.assetId) {
      getAsset(activeSubmission.assetId).then((asset) => {
        if (!cancelled) setHistoricalAssetUrl(asset?.dataUrl ?? null);
      });
    } else {
      setHistoricalAssetUrl(null);
    }
    return () => {
      cancelled = true;
    };
  }, [activeSubmission?.id, activeSubmission?.assetId, activeSubmission?.submissionType]);

  if (!mission) {
    return (
      <AppShell title="Mission Not Found">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-white/10 dark:bg-[#0B1024]">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            We could not find that mission ID.
          </p>
          <Link
            to="/missions"
            className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-violet-600 dark:text-cyan-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Missions</span>
          </Link>
        </div>
      </AppShell>
    );
  }

  const unlocked = isMissionUnlocked(mission, skillMissions, state.submissions);
  const status = computeMissionStatus(
    mission,
    skillMissions,
    state.submissions,
    state.drafts,
    submitting ? mission.id : null,
  );
  const nextMission = skillMissions.find((m) => m.day === mission.day + 1);
  const nextUnlocked = nextMission
    ? isMissionUnlocked(nextMission, skillMissions, state.submissions)
    : false;

  const handleTextChange = (nextText: string) => {
    setTextContent(nextText);
    const now = new Date().toISOString();
    setLastSavedAt(now);
    saveDraft({
      missionId: mission.id,
      textContent: nextText,
      assetId: imageMeta?.assetId,
      fileName: imageMeta?.fileName,
      mimeType: imageMeta?.mimeType,
      updatedAt: now,
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    setSubmitError(null);

    try {
      const optimized = await optimizeSubmissionImage(file);
      const assetId = `asset-${mission.id}-${Date.now()}`;
      await saveAsset({
        id: assetId,
        dataUrl: optimized.dataUrl,
        fileName: file.name,
        mimeType: optimized.mimeType,
        sizeBytes: optimized.sizeBytes,
        createdAt: new Date().toISOString(),
      });
      const meta = { assetId, fileName: file.name, mimeType: optimized.mimeType };
      const now = new Date().toISOString();
      setImageDataUrl(optimized.dataUrl);
      setImageMeta(meta);
      setLastSavedAt(now);
      saveDraft({
        missionId: mission.id,
        textContent,
        assetId,
        fileName: file.name,
        mimeType: optimized.mimeType,
        updatedAt: now,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not read the selected image. Please try another PNG, JPG, or WebP file.',
      );
    } finally {
      inputEl.value = '';
    }
  };

  const handleSupportingFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    setSubmitError(null);
    if (file.size > 50 * 1024) {
      setSubmitError('Supporting text/code file must be 50 KB or smaller.');
      inputEl.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result.slice(0, 6000) : '';
      setSupportingFile({ name: file.name, content });
      inputEl.value = '';
    };
    reader.onerror = () => {
      setSubmitError('Unable to read the supporting file.');
      inputEl.value = '';
    };
    reader.readAsText(file);
  };

  const runProofCheck = async () => {
    if (submitting) return;
    setSubmitError(null);

    const isImageMission = mission.submissionFormat === 'image';
    if (isImageMission && !imageDataUrl) {
      setSubmitError('Please upload your poster image deliverable before running the Proof Checker.');
      return;
    }
    if (!isImageMission && textContent.trim().length < 20) {
      setSubmitError('Please write at least 20 characters for your deliverable before submitting.');
      return;
    }

    const startedAt = performance.now();
    setSubmitting(true);
    try {
      const feedback = await requestProofEvaluation({
        missionId: mission.id,
        submissionType: isImageMission ? 'image' : 'text',
        textContent: textContent.trim(),
        imageDataUrl: isImageMission ? imageDataUrl ?? undefined : undefined,
        projectDescription: projectDescription.trim() || undefined,
        supportingFileName: supportingFile?.name,
        supportingFileContent: supportingFile?.content,
      });

      const savedSub = recordSubmission({
        missionId: mission.id,
        submissionType: isImageMission ? 'image' : 'text',
        content: isImageMission
          ? textContent.trim() || imageMeta?.fileName || 'Poster Design Image'
          : textContent.trim(),
        assetId: isImageMission ? imageMeta?.assetId : undefined,
        fileName: isImageMission ? imageMeta?.fileName : undefined,
        mimeType: isImageMission ? imageMeta?.mimeType : undefined,
        feedback,
      });

      setLastCheckMs(Math.round(performance.now() - startedAt));
      setSelectedVersion(savedSub.version);
      window.setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'AI Proof Checker failed. Your draft is safe—please retry.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForProofCheck = (e: React.FormEvent) => {
    e.preventDefault();
    void runProofCheck();
  };

  const handleLoadVersionIntoEditor = async (versionNumber: number) => {
    const sub = missionSubmissions.find((s) => s.version === versionNumber);
    if (!sub) return;
    if (sub.submissionType === 'text') {
      handleTextChange(sub.content);
    } else if (sub.assetId) {
      const asset = await getAsset(sub.assetId);
      if (asset) {
        setImageDataUrl(asset.dataUrl);
        setImageMeta({
          assetId: asset.id,
          fileName: asset.fileName,
          mimeType: asset.mimeType,
        });
      }
    }
  };

  return (
    <AppShell
      title={`Day ${mission.day}: ${mission.title}`}
      subtitle={`${SKILLS[mission.skillId].title} · ~${mission.estimatedMinutes} min · Status: ${status}`}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/missions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Missions</span>
        </Link>

        {unlocked && (
          <button
            type="button"
            onClick={() => setFocusOpen((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-200"
          >
            <Timer className="h-4 w-4" />
            <span>{focusOpen ? 'Hide EKAGRA Focus Mode' : 'Open EKAGRA Focus Mode'}</span>
          </button>
        )}
      </div>

      {!unlocked ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-white/10 dark:bg-[#0B1024]">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Mission Locked
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Complete Day {mission.day - 1} and receive a Ready verdict from the AI Proof Checker to
            unlock this mission.
          </p>
          <div className="mt-5">
            <Link
              to={`/missions/${skillMissions.find((m) => m.day === mission.day - 1)?.id ?? ''}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
            >
              <span>Go to Day {mission.day - 1}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {focusOpen && (
            <EkagraFocusTimer
              missionId={mission.id}
              missionTitle={`Day ${mission.day}: ${mission.title}`}
              onReturnToMission={() => setFocusOpen(false)}
            />
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Mission Brief & Criteria */}
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024] lg:col-span-5">
              <div>
                <h2 className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                  Learning Objective
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {mission.objective}
                </p>
              </div>

              <div>
                <h2 className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                  Step-by-Step Instructions
                </h2>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-slate-700 dark:text-slate-300">
                  {mission.instructions.map((stepText, idx) => (
                    <li key={idx}>{stepText}</li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
                <p className="text-xs font-semibold text-slate-800 dark:text-white">
                  Required Deliverable
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {mission.deliverable}
                </p>
              </div>

              <div>
                <h2 className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                  Acceptance Criteria
                </h2>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {mission.acceptanceCriteria.map((crit, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                      <span>{crit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
                <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                  Helpful Guidance
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {mission.guidanceExample}
                </p>
              </div>
            </section>

            {/* Right Column: Deliverable Editor & AI Proof Checker */}
            <section className="space-y-6 lg:col-span-7">
              <form
                onSubmit={handleSubmitForProofCheck}
                className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0B1024]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Your Deliverable Submission
                  </h2>
                  {lastSavedAt && (
                    <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      Draft autosaved at {new Date(lastSavedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>

                {mission.submissionFormat === 'image' ? (
                  <div className="mt-4 space-y-4">
                    <label
                      htmlFor="poster-upload"
                      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition-colors hover:border-[#7C3AED] dark:border-white/20 dark:bg-[#050816]"
                    >
                      <Upload className="h-6 w-6 text-cyan-400" />
                      <span className="mt-2 text-sm font-medium text-slate-800 dark:text-white">
                        {imageMeta ? `Replace ${imageMeta.fileName}` : 'Upload Poster Image (PNG, JPG, WebP)'}
                      </span>
                      <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Max 5 MB · Saved locally in IndexedDB across refreshes
                      </span>
                      <input
                        id="poster-upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleImageUpload}
                        className="sr-only"
                      />
                    </label>

                    {imageDataUrl && (
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#050816] dark:border-white/10">
                        <img
                          src={imageDataUrl}
                          alt={`Draft deliverable for ${mission.title}`}
                          referrerPolicy="no-referrer"
                          className="max-h-80 w-full object-contain"
                        />
                        <div className="flex items-center justify-between border-t border-white/10 px-3 py-2 text-xs text-slate-400">
                          <span className="flex items-center gap-1.5">
                            <FileImage className="h-3.5 w-3.5 text-cyan-400" />
                            {imageMeta?.fileName}
                          </span>
                          <span>Stored in IndexedDB</span>
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="poster-notes"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Optional design notes for the AI Proof Checker
                      </label>
                      <textarea
                        id="poster-notes"
                        rows={2}
                        value={textContent}
                        onChange={(e) => handleTextChange(e.target.value)}
                        placeholder="Describe your colour or layout choices (optional)..."
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#7C3AED] focus:outline-none dark:border-white/15 dark:bg-[#050816] dark:text-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <label
                      htmlFor="writing-deliverable"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Write or paste your deliverable below (autosaves automatically)
                    </label>
                    <textarea
                      id="writing-deliverable"
                      rows={9}
                      value={textContent}
                      onChange={(e) => handleTextChange(e.target.value)}
                      placeholder="Draft your mission submission here..."
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-4 text-sm leading-relaxed text-slate-900 focus:border-[#7C3AED] focus:outline-none dark:border-white/15 dark:bg-[#050816] dark:text-white"
                    />
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num">
                        {textContent.trim() ? textContent.trim().split(/\s+/).length : 0} words
                      </span>
                      <span>Min 20 characters</span>
                    </div>
                  </div>
                )}

                <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 dark:border-white/10 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="proof-project-desc"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Project brief / goal context (optional)
                    </label>
                    <input
                      id="proof-project-desc"
                      type="text"
                      value={projectDescription}
                      onChange={(e) => setProjectDescription(e.target.value)}
                      maxLength={300}
                      placeholder="Who is this deliverable made for?"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7C3AED] focus:outline-none dark:border-white/15 dark:bg-[#050816] dark:text-white"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Supporting text/code notes (optional, max 50 KB)
                    </span>
                    <div className="mt-1.5 flex items-center gap-2">
                      <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#7C3AED] dark:border-white/15 dark:bg-[#050816] dark:text-slate-200">
                        <FileCode2 className="h-3.5 w-3.5 text-cyan-400" />
                        <span>{supportingFile ? supportingFile.name : 'Attach .txt / .md / .html'}</span>
                        <input
                          type="file"
                          accept=".txt,.md,.html,.css,.js,.json,.csv"
                          onChange={handleSupportingFileUpload}
                          className="sr-only"
                        />
                      </label>
                      {supportingFile && (
                        <button
                          type="button"
                          onClick={() => setSupportingFile(null)}
                          aria-label="Remove supporting file"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-500 hover:text-rose-400 dark:border-white/15"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-200"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      <div>
                        <p className="font-medium">Could not complete Proof Check</p>
                        <p className="mt-0.5 text-xs opacity-90">{submitError}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void runProofCheck()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/40 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/15 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-1.5">
                    <NeuralCoreIndicator
                      label={submitting ? 'AI Proof Checker Analyzing...' : 'AI Proof Checker Ready'}
                      active={submitting}
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {mission.completionRequirements}
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Checking Proof...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>
                          {missionSubmissions.length > 0
                            ? 'Resubmit to AI Proof Checker'
                            : 'Submit to AI Proof Checker'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* AI Proof Checker Feedback & Version History */}
              {activeSubmission && (
                <div
                  ref={resultRef}
                  className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface"
                  data-testid="proof-checker-result"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        AI Proof Checker Feedback · Version {activeSubmission.version}
                        {lastCheckMs !== null && activeSubmission.version === missionSubmissions[0]?.version
                          ? ` · ${(lastCheckMs / 1000).toFixed(1)}s`
                          : ''}
                      </p>
                      <h3 className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-white">
                        Verdict:{' '}
                        <span
                          className={
                            activeSubmission.verdict === 'Ready'
                              ? 'text-cyan-500'
                              : activeSubmission.verdict === 'Almost there'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }
                        >
                          {activeSubmission.verdict}
                        </span>
                      </h3>
                    </div>

                    {missionSubmissions.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <History className="h-3.5 w-3.5 text-slate-400" />
                        {missionSubmissions.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSelectedVersion(sub.version)}
                            className={`rounded-md px-2.5 py-1 font-mono-num text-xs font-medium ${
                              activeSubmission.version === sub.version
                                ? 'bg-[#7C3AED] text-white'
                                : 'border border-slate-300 text-slate-600 dark:border-white/15 dark:text-slate-300'
                            }`}
                          >
                            v{sub.version}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {activeSubmission.feedback.summary}
                  </p>

                  <div className="mt-5 grid gap-5 sm:grid-cols-2">
                    <div>
                      <h4 className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                        Strengths Observed
                      </h4>
                      {activeSubmission.feedback.strengths.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-500">
                          Address the improvements below first so strengths can shine clearly.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          {activeSubmission.feedback.strengths.map((s, idx) => (
                            <li key={idx}>· {s}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-amber-600 dark:text-amber-300">
                        Actionable Improvements
                      </h4>
                      {activeSubmission.feedback.improvements.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-500">No major gaps identified.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          {activeSubmission.feedback.improvements.map((imp, idx) => (
                            <li key={idx}>· {imp}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {activeSubmission.feedback.problems &&
                    activeSubmission.feedback.problems.length > 0 && (
                      <div className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
                        <h4 className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                          Specific Problems Flagged
                        </h4>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                          {activeSubmission.feedback.problems.map((prob, idx) => (
                            <li key={idx}>· {prob}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {activeSubmission.feedback.nextSteps.length > 0 && (
                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#050816]">
                      <h4 className="text-xs font-semibold text-slate-800 dark:text-white">
                        Concrete Next Steps
                      </h4>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {activeSubmission.feedback.nextSteps.map((stepText, idx) => (
                          <li key={idx}>· {stepText}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Snapshot of what was submitted in this version */}
                  <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Submitted v{activeSubmission.version} on{' '}
                        {new Date(activeSubmission.createdAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleLoadVersionIntoEditor(activeSubmission.version)}
                        className="text-xs font-medium text-violet-600 hover:underline dark:text-cyan-300"
                      >
                        Load v{activeSubmission.version} into editor
                      </button>
                    </div>

                    {activeSubmission.submissionType === 'image' && historicalAssetUrl ? (
                      <img
                        src={historicalAssetUrl}
                        alt={`Submitted version ${activeSubmission.version}`}
                        referrerPolicy="no-referrer"
                        className="mt-3 max-h-48 rounded-lg border border-white/10 object-contain"
                      />
                    ) : activeSubmission.submissionType === 'text' ? (
                      <p className="mt-2 max-h-32 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-100 p-3 text-xs text-slate-700 dark:bg-[#050816] dark:text-slate-300">
                        {activeSubmission.content}
                      </p>
                    ) : null}
                  </div>

                  {activeSubmission.feedback.completionEligible && (
                    <div className="mt-5 space-y-3">
                      <CelebrationBurst
                        active={!state.preferences.reducedMotion}
                        title={`Day ${mission.day} Complete — Constellation Star Illuminated`}
                        subtitle={activeSubmission.feedback.portfolioSummary}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
                        <div className="text-xs text-cyan-900 dark:text-cyan-100">
                          <p className="font-semibold">Mission Verified &amp; Added to Prooffolio</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Link
                            to="/prooffolio"
                            className="rounded-lg border border-cyan-500/40 px-3.5 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-500/15 dark:text-cyan-200"
                          >
                            View Prooffolio
                          </Link>
                          {nextMission && nextUnlocked && (
                            <button
                              type="button"
                              onClick={() => navigate(`/missions/${nextMission.id}`)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                            >
                              <span>Next: Day {nextMission.day}</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {/* AI Mission, Writing & Design Assistants */}
              <MissionAiAssistants
                mission={mission}
                textContent={textContent}
                imageDataUrl={imageDataUrl}
              />
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
