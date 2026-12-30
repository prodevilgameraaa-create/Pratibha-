import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';

type OpsSubTab = 'users' | 'web_projects' | 'ai_usage' | 'audit_logs';

interface OpsUserRow {
  id: string;
  accountId: string | null;
  email: string;
  displayName: string;
  role: string;
  selectedSkillId: string | null;
  submissionCount: number;
  completedLessons: number;
  webProjectsCount: number;
  createdAt: string;
  lastActiveAt: string;
}

interface OpsWebProjectRow {
  id: string;
  ownerActorKey: string;
  title: string;
  slug: string;
  publishedSlug: string | null;
  status: string;
  themeId: string;
  pageCount: number;
  blockCount: number;
  updatedAt: string;
  publishedAt: string | null;
}

interface OpsAiUsage {
  totalCalls: number;
  successCalls: number;
  failedCalls: number;
  successRatePct: number;
  avgLatencyMs: number;
  callsLast24h: number;
  byAction: Array<{
    action: string;
    total: number;
    succeeded: number;
    failed: number;
    avgLatencyMs: number;
  }>;
  recentErrors: Array<{
    id: string;
    action: string;
    model: string;
    errorCode: string;
    createdAt: string;
  }>;
}

interface OpsAuditLogRow {
  id: string;
  actorEmail: string;
  actionType: string;
  targetType: string;
  targetId: string;
  detailsSummary: string;
  createdAt: string;
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const d = Date.parse(iso);
  if (!Number.isFinite(d)) return '—';
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OwnerPlatformOpsTab({ ownerToken }: { ownerToken: string | null }) {
  const [subTab, setSubTab] = useState<OpsSubTab>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [users, setUsers] = useState<OpsUserRow[]>([]);
  const [projects, setProjects] = useState<OpsWebProjectRow[]>([]);
  const [projectTotals, setProjectTotals] = useState({ totalProjects: 0, publishedCount: 0, draftCount: 0 });
  const [aiUsage, setAiUsage] = useState<OpsAiUsage | null>(null);
  const [auditLogs, setAuditLogs] = useState<OpsAuditLogRow[]>([]);

  const loadAll = useCallback(async () => {
    if (!ownerToken) return;
    setLoading(true);
    setError(null);
    const headers: Record<string, string> = { Authorization: `Bearer ${ownerToken}` };
    try {
      const [uRes, pRes, aRes, lRes] = await Promise.all([
        fetch('/api/owner/ops/users', { credentials: 'include', headers }),
        fetch('/api/owner/ops/web-projects', { credentials: 'include', headers }),
        fetch('/api/owner/ops/ai-usage', { credentials: 'include', headers }),
        fetch('/api/owner/ops/audit-logs', { credentials: 'include', headers }),
      ]);
      const [uJson, pJson, aJson, lJson] = await Promise.all([
        uRes.json(),
        pRes.json(),
        aRes.json(),
        lRes.json(),
      ]);
      if (!uRes.ok || !uJson.ok) throw new Error(uJson.error || 'Failed to load user directory.');
      setUsers(uJson.users ?? []);
      setProjects(pJson.projects ?? []);
      if (pJson.totals) setProjectTotals(pJson.totals);
      setAiUsage(aJson.usage ?? null);
      setAuditLogs(lJson.logs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform operations data.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080C1F] p-4">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'users' as const, label: 'Users & Activity', icon: Users },
            { id: 'web_projects' as const, label: 'Web Editor Sites', icon: Globe },
            { id: 'ai_usage' as const, label: 'AI Usage', icon: Bot },
            { id: 'audit_logs' as const, label: 'Audit Logs', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-white/10 bg-[#050816] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#080C1F] py-14 text-sm text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
          <span>Loading platform operations...</span>
        </div>
      ) : subTab === 'users' ? (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#080C1F]">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Account ID</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Progress</th>
                <th className="px-4 py-3 font-medium">Web Sites</th>
                <th className="px-4 py-3 font-medium">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No registered users found yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{u.displayName}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-num text-cyan-300">{u.accountId || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${u.role === 'owner' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono-num">
                      {u.completedLessons} lessons · {u.submissionCount} proofs
                    </td>
                    <td className="px-4 py-3 font-mono-num">{u.webProjectsCount}</td>
                    <td className="px-4 py-3 text-slate-400">{fmtDate(u.lastActiveAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : subTab === 'web_projects' ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Total Sites</p>
              <p className="mt-1 font-display text-2xl font-bold text-white font-mono-num">{projectTotals.totalProjects}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Published Live</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-300 font-mono-num">{projectTotals.publishedCount}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Drafts</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-300 font-mono-num">{projectTotals.draftCount}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#080C1F]">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Theme</th>
                  <th className="px-4 py-3 font-medium">Structure</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 font-medium">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No Web Editor projects created yet.
                    </td>
                  </tr>
                ) : (
                  projects.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{p.title}</p>
                        <p className="font-mono-num text-[11px] text-slate-400">/{p.slug}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${p.status === 'published' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 capitalize">{p.themeId}</td>
                      <td className="px-4 py-3 font-mono-num">{p.pageCount} pages · {p.blockCount} blocks</td>
                      <td className="px-4 py-3 text-slate-400">{fmtDate(p.updatedAt)}</td>
                      <td className="px-4 py-3">
                        {p.status === 'published' && p.publishedSlug ? (
                          <a
                            href={`/sites/${p.publishedSlug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                          >
                            <span>View</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : subTab === 'ai_usage' && aiUsage ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Total AI Requests</p>
              <p className="mt-1 font-display text-2xl font-bold text-white font-mono-num">{aiUsage.totalCalls}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Success Rate</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-300 font-mono-num">{aiUsage.successRatePct}%</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Avg Latency</p>
              <p className="mt-1 font-display text-2xl font-bold text-cyan-300 font-mono-num">{aiUsage.avgLatencyMs} ms</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <p className="text-xs text-slate-400">Last 24h</p>
              <p className="mt-1 font-display text-2xl font-bold text-violet-300 font-mono-num">{aiUsage.callsLast24h}</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <h3 className="flex items-center gap-2 text-xs font-bold text-white">
                <Activity className="h-4 w-4 text-cyan-300" />
                <span>Breakdown by Feature</span>
              </h3>
              {aiUsage.byAction.length === 0 ? (
                <p className="mt-4 text-xs text-slate-400">No AI requests logged yet.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {aiUsage.byAction.map((a) => (
                    <li key={a.action} className="flex items-center justify-between rounded-lg bg-[#050816] px-3 py-2">
                      <span className="font-mono-num text-white">{a.action}</span>
                      <span className="text-slate-300 font-mono-num">
                        {a.succeeded}/{a.total} ok · {a.avgLatencyMs}ms
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-4">
              <h3 className="text-xs font-bold text-white">Recent AI Errors</h3>
              {aiUsage.recentErrors.length === 0 ? (
                <p className="mt-4 text-xs text-emerald-300">No AI errors recorded.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {aiUsage.recentErrors.map((err) => (
                    <li key={err.id} className="flex items-center justify-between rounded-lg bg-rose-500/10 px-3 py-2 text-rose-200">
                      <span>{err.action} · {err.errorCode}</span>
                      <span className="text-[11px] opacity-80">{fmtDate(err.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#080C1F]">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    No owner audit events recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-mono-num text-cyan-300">{l.actionType}</td>
                    <td className="px-4 py-3 text-slate-300">{l.actorEmail}</td>
                    <td className="px-4 py-3 text-slate-200">{l.detailsSummary}</td>
                    <td className="px-4 py-3 text-slate-400">{fmtDate(l.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
