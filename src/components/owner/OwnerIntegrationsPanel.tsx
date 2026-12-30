import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { IntegrationItemStatus } from '../../lib/runtimeConfigRules.ts';

interface DatabaseHealthInfo {
  dbEngine: 'sqlite';
  customSqlitePath: boolean;
  supabaseConfigured: boolean;
  tableCount: number;
  userCount: number;
  subscriptionCount: number;
  couponCount: number;
  orderCount: number;
  backupCount: number;
  latestBackupAt: string | null;
  dbSizeBytes: number;
  integrityCheck: string;
}

interface IntegrationsResponse {
  ok: boolean;
  readyForPublicLaunch: boolean;
  blockers: string[];
  items: IntegrationItemStatus[];
  databaseHealth?: DatabaseHealthInfo;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OwnerIntegrationsPanel({
  getAuthHeaders,
}: {
  getAuthHeaders: () => Record<string, string>;
}) {
  const [loading, setLoading] = useState(true);
  const [backingUp, setBackingUp] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<IntegrationsResponse | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/owner/integrations', {
        method: 'GET',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = (await res.json()) as IntegrationsResponse & { error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Unable to load integration readiness status.');
      }
      setReport(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to check server configuration right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  const handleCreateBackup = useCallback(async () => {
    setBackingUp(true);
    setBackupNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/owner/database/backup', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        backup?: { fileName: string; sizeBytes: number; integrityCheck: string; tableCount: number };
        databaseHealth?: DatabaseHealthInfo;
      };
      if (!res.ok || !json.ok || !json.backup) {
        throw new Error(json.error || 'Failed to create verified backup.');
      }
      setBackupNotice(
        `Verified backup saved: ${json.backup.fileName} (${formatBytes(json.backup.sizeBytes)}, ${json.backup.tableCount} tables, integrity=${json.backup.integrityCheck}).`,
      );
      if (json.databaseHealth) {
        setReport((cur) => (cur ? { ...cur, databaseHealth: json.databaseHealth } : cur));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create database backup.');
    } finally {
      setBackingUp(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#080C1F] py-14 text-sm text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
        <span>Checking live server integration readiness...</span>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-sm text-rose-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{error || 'Configuration status unavailable.'}</p>
          <button
            type="button"
            onClick={() => void loadReport()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const db = report.databaseHealth;

  return (
    <div className="space-y-6">
      <div
        className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-5 ${
          report.readyForPublicLaunch
            ? 'border-emerald-400/35 bg-emerald-500/10'
            : 'border-amber-400/35 bg-amber-500/10'
        }`}
      >
        <div className="space-y-1 max-w-2xl">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-white">
            {report.readyForPublicLaunch ? (
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-300" />
            )}
            <span>
              {report.readyForPublicLaunch
                ? 'Required Production Integrations Configured'
                : `Not Ready for Public Launch (${report.blockers.length} blocker${
                    report.blockers.length === 1 ? '' : 's'
                  })`}
            </span>
          </p>
          <p className="text-xs leading-relaxed text-slate-200">
            This status checks server environment presence only — secret values are never sent to the
            browser. See <code className="font-mono text-cyan-200">docs/PRODUCTION_SETUP.md</code> for
            setup steps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadReport()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/20 bg-[#080C1F] px-3.5 py-1.5 text-xs font-semibold text-white hover:border-cyan-400/50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </button>
      </div>

      {db && (
        <section className="rounded-2xl border border-cyan-400/25 bg-[#080C1F] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="h-4 w-4 text-cyan-300" />
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Database Health & Backup Status
                </h2>
                <p className="text-[11px] text-slate-400">
                  {db.supabaseConfigured
                    ? 'Supabase env configured (SQLite active until cutover)'
                    : db.customSqlitePath
                      ? 'Persistent SQLITE_DB_PATH configured'
                      : 'Default local SQLite path (ephemeral in container previews — configure Supabase or persistent disk)'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={backingUp}
              onClick={() => void handleCreateBackup()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-[#050816] hover:bg-cyan-400 disabled:opacity-60"
            >
              {backingUp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
              <span>{backingUp ? 'Backing Up...' : 'Create Verified Backup'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Integrity</p>
              <p className={`mt-1 font-mono-num font-bold ${db.integrityCheck === 'ok' ? 'text-emerald-300' : 'text-amber-300'}`}>
                {db.integrityCheck}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Tables / Size</p>
              <p className="mt-1 font-mono-num font-bold text-white">
                {db.tableCount} · {formatBytes(db.dbSizeBytes)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Users</p>
              <p className="mt-1 font-mono-num font-bold text-white">{db.userCount}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Subscriptions</p>
              <p className="mt-1 font-mono-num font-bold text-white">{db.subscriptionCount}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Coupons / Orders</p>
              <p className="mt-1 font-mono-num font-bold text-white">
                {db.couponCount} / {db.orderCount}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Backups</p>
              <p className="mt-1 font-mono-num font-bold text-cyan-300">{db.backupCount}</p>
            </div>
          </div>

          {db.latestBackupAt && (
            <p className="text-[11px] font-mono-num text-slate-400">
              Latest verified backup: {new Date(db.latestBackupAt).toLocaleString('en-IN')}
            </p>
          )}
          {backupNotice && (
            <p className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100 break-words">
              {backupNotice}
            </p>
          )}
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {report.items.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#080C1F] p-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-cyan-300">{item.category}</p>
                  <h3 className="font-display text-base font-bold text-white">{item.label}</h3>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                    item.configured ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {item.configured ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {item.configured ? 'Configured' : 'Needs Setup'}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">{item.summary}</p>

              {item.missingEnvVars.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-[#050816] p-3">
                  <p className="text-[11px] font-semibold text-slate-200">Missing variables:</p>
                  <p className="mt-1 font-mono text-[11px] text-amber-200 break-words">
                    {item.missingEnvVars.join(', ')}
                  </p>
                </div>
              )}

              <ul className="space-y-1 text-[11px] text-slate-400">
                {item.setupSteps.map((step) => (
                  <li key={step}>· {step}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
              <span className="text-slate-400">
                {item.requiredForPublicLaunch ? 'Required for public launch' : 'Optional / phase 2'}
              </span>
              {item.externalApprovalRequired && (
                <span className="text-violet-300">External account / approval required</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
