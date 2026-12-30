import crypto from 'node:crypto';
import { getDb } from './db.ts';

export interface AiUsageSummary {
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

export function recordAiUsageLog(params: {
  action: string;
  model: string;
  status: 'ok' | 'error';
  latencyMs: number;
  actorKey?: string | null;
  userRole?: string | null;
  errorCode?: string | null;
}): void {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO ai_usage_logs (
        id, action, model, status, latency_ms, actor_key, user_role, error_code, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `aiu_${crypto.randomBytes(8).toString('hex')}`,
      params.action.slice(0, 64),
      params.model.slice(0, 64),
      params.status,
      Math.max(0, Math.round(params.latencyMs)),
      params.actorKey ? params.actorKey.slice(0, 80) : null,
      params.userRole ? params.userRole.slice(0, 24) : null,
      params.errorCode ? params.errorCode.slice(0, 64) : null,
      new Date().toISOString(),
    );
  } catch {
    // Never fail an AI request just because telemetry insert failed
  }
}

export function getAiUsageSummary(): AiUsageSummary {
  const db = getDb();
  const totals = db
    .prepare(`
      SELECT
        COUNT(*) AS total_calls,
        SUM(CASE WHEN status = 'ok' THEN 1 ELSE 0 END) AS ok_calls,
        SUM(CASE WHEN status != 'ok' THEN 1 ELSE 0 END) AS err_calls,
        AVG(latency_ms) AS avg_latency
      FROM ai_usage_logs
    `)
    .get() as {
    total_calls?: number;
    ok_calls?: number | null;
    err_calls?: number | null;
    avg_latency?: number | null;
  };

  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const last24 = db
    .prepare(`SELECT COUNT(*) AS cnt FROM ai_usage_logs WHERE created_at >= ?`)
    .get(sinceIso) as { cnt?: number };

  const byActionRows = db
    .prepare(`
      SELECT
        action,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'ok' THEN 1 ELSE 0 END) AS ok_cnt,
        SUM(CASE WHEN status != 'ok' THEN 1 ELSE 0 END) AS err_cnt,
        AVG(latency_ms) AS avg_latency
      FROM ai_usage_logs
      GROUP BY action
      ORDER BY total DESC
      LIMIT 20
    `)
    .all() as Array<{
    action: string;
    total: number;
    ok_cnt: number | null;
    err_cnt: number | null;
    avg_latency: number | null;
  }>;

  const recentErrorRows = db
    .prepare(`
      SELECT id, action, model, error_code, created_at
      FROM ai_usage_logs
      WHERE status != 'ok'
      ORDER BY created_at DESC
      LIMIT 20
    `)
    .all() as Array<{
    id: string;
    action: string;
    model: string;
    error_code: string | null;
    created_at: string;
  }>;

  const totalCalls = Number(totals?.total_calls ?? 0);
  const successCalls = Number(totals?.ok_calls ?? 0);
  const failedCalls = Number(totals?.err_calls ?? 0);

  return {
    totalCalls,
    successCalls,
    failedCalls,
    successRatePct: totalCalls > 0 ? Math.round((successCalls / totalCalls) * 1000) / 10 : 100,
    avgLatencyMs: Math.round(Number(totals?.avg_latency ?? 0)),
    callsLast24h: Number(last24?.cnt ?? 0),
    byAction: byActionRows.map((r) => ({
      action: r.action,
      total: Number(r.total),
      succeeded: Number(r.ok_cnt ?? 0),
      failed: Number(r.err_cnt ?? 0),
      avgLatencyMs: Math.round(Number(r.avg_latency ?? 0)),
    })),
    recentErrors: recentErrorRows.map((r) => ({
      id: r.id,
      action: r.action,
      model: r.model,
      errorCode: r.error_code ?? 'UNKNOWN_ERROR',
      createdAt: r.created_at,
    })),
  };
}
