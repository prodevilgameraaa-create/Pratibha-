import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getDb, getDbStartupDiagnostics, getResolvedDbPaths, isSupabaseEnvConfigured } from './db.ts';

export interface BackupResult {
  ok: true;
  backupFile: string;
  sizeBytes: number;
  integrityCheck: string;
  tableCount: number;
  createdAt: string;
}

export interface DatabaseHealthReport {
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

function safeCount(db: DatabaseSync, table: string): number {
  try {
    const row = db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get() as { count?: number } | undefined;
    return Number(row?.count ?? 0);
  } catch {
    return 0;
  }
}

export function getDatabaseHealthReport(): DatabaseHealthReport {
  const db = getDb();
  const { dbFile } = getResolvedDbPaths();
  const diag = getDbStartupDiagnostics();
  let dbSizeBytes = 0;
  try {
    dbSizeBytes = fs.statSync(dbFile).size;
  } catch {
    dbSizeBytes = 0;
  }
  let integrityCheck = 'unknown';
  try {
    const row = db.prepare('PRAGMA quick_check').get() as { quick_check?: string } | undefined;
    integrityCheck = row?.quick_check ?? 'unknown';
  } catch {
    integrityCheck = 'error';
  }
  const tables = db
    .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .get() as { count?: number } | undefined;

  return {
    dbEngine: 'sqlite',
    customSqlitePath: diag.customSqlitePath,
    supabaseConfigured: isSupabaseEnvConfigured(),
    tableCount: Number(tables?.count ?? 0),
    userCount: safeCount(db, 'users'),
    subscriptionCount: safeCount(db, 'subscriptions'),
    couponCount: safeCount(db, 'coupons'),
    orderCount: safeCount(db, 'payment_orders'),
    backupCount: diag.backupCount,
    latestBackupAt: diag.latestBackupAt,
    dbSizeBytes,
    integrityCheck,
  };
}

export function createVerifiedSqliteBackup(customDir?: string): BackupResult {
  const db = getDb();
  const { dataDir } = getResolvedDbPaths();
  const backupDir = customDir ? path.resolve(customDir) : path.join(dataDir, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `pratibha-backup-${stamp}.db`);
  const escaped = backupFile.replace(/'/g, "''");

  // Online atomic snapshot safe while WAL mode is active
  db.exec(`VACUUM INTO '${escaped}'`);

  // Open the snapshot read-only to confirm integrity and table count
  const verifyDb = new DatabaseSync(backupFile, { readOnly: true });
  try {
    const row = verifyDb.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined;
    const integrityCheck = row?.integrity_check ?? 'unknown';
    if (integrityCheck !== 'ok') {
      throw new Error(`Backup integrity check failed: ${integrityCheck}`);
    }
    const tables = verifyDb
      .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table'")
      .get() as { count?: number } | undefined;

    const stat = fs.statSync(backupFile);
    return {
      ok: true,
      backupFile,
      sizeBytes: stat.size,
      integrityCheck,
      tableCount: tables?.count ?? 0,
      createdAt: new Date().toISOString(),
    };
  } finally {
    verifyDb.close();
  }
}
