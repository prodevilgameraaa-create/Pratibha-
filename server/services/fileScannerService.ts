import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type { FileScanStatus } from '../../src/types/marketplace.ts';
import { getResolvedDbPaths } from './db.ts';

export interface MalwareScanResult {
  status: FileScanStatus;
  engine: string;
  detail: string;
  quarantine: boolean;
}

export function getDeliveryStorageDir(): string {
  const override = process.env.DELIVERY_STORAGE_DIR?.trim() || process.env.UPLOAD_STORAGE_DIR?.trim();
  const base = override ? path.resolve(override) : getResolvedDbPaths().dataDir;
  const dir = path.join(base, 'deliveries');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getQuarantineStorageDir(): string {
  const override = process.env.DELIVERY_STORAGE_DIR?.trim() || process.env.UPLOAD_STORAGE_DIR?.trim();
  const base = override ? path.resolve(override) : getResolvedDbPaths().dataDir;
  const dir = path.join(base, 'quarantine');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function resolveSafeDeliveryFilePath(storedName: string, quarantined: boolean): string | null {
  const clean = path.basename(storedName).trim();
  if (!clean || clean !== storedName || !/^[a-zA-Z0-9._-]+$/.test(clean)) {
    return null;
  }
  const baseDir = quarantined ? getQuarantineStorageDir() : getDeliveryStorageDir();
  const resolved = path.resolve(baseDir, clean);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function isClamAvConfigured(): boolean {
  return Boolean(process.env.CLAMAV_HOST?.trim());
}

export function getScannerCapability(): { configured: boolean; label: string } {
  if (isClamAvConfigured()) {
    return {
      configured: true,
      label: 'Signature checks + ClamAV malware scanner active',
    };
  }
  return {
    configured: false,
    label: 'SCAN UNAVAILABLE (no external malware scanner configured; file-type & signature checks active)',
  };
}

/**
 * Streams a buffer directly to a configured ClamAV clamd daemon (INSTREAM protocol).
 * Never executes uploaded files or invokes a shell.
 */
async function scanBufferWithClamAv(buffer: Buffer): Promise<MalwareScanResult> {
  const host = process.env.CLAMAV_HOST?.trim();
  const port = Number(process.env.CLAMAV_PORT || 3310);
  if (!host || !Number.isFinite(port) || port <= 0) {
    return {
      status: 'scan_unavailable',
      engine: 'none',
      detail: 'No external malware-scanning service is configured (SCAN UNAVAILABLE).',
      quarantine: false,
    };
  }

  return new Promise<MalwareScanResult>((resolve) => {
    const socket = net.createConnection({ host, port });
    let response = '';
    let settled = false;

    const finish = (result: MalwareScanResult) => {
      if (settled) return;
      settled = true;
      try {
        socket.destroy();
      } catch {
        // Ignore destroy errors
      }
      resolve(result);
    };

    socket.setTimeout(8000, () => {
      finish({
        status: 'error',
        engine: 'clamav',
        detail: 'Malware scanner timed out (file held until verified or reviewed).',
        quarantine: false,
      });
    });

    socket.on('error', () => {
      finish({
        status: 'scan_unavailable',
        engine: 'clamav-unreachable',
        detail: 'Malware scanning service could not be reached (SCAN UNAVAILABLE).',
        quarantine: false,
      });
    });

    socket.on('data', (chunk) => {
      response += chunk.toString('utf8');
    });

    socket.on('end', () => {
      const text = response.replace(/\0/g, '').trim();
      if (/OK$/i.test(text)) {
        finish({
          status: 'clean',
          engine: 'clamav',
          detail: 'ClamAV malware scan reported no threats.',
          quarantine: false,
        });
      } else if (/FOUND$/i.test(text)) {
        finish({
          status: 'quarantined',
          engine: 'clamav',
          detail: `Malware detected by ClamAV: ${text.slice(0, 120)}`,
          quarantine: true,
        });
      } else {
        finish({
          status: 'error',
          engine: 'clamav',
          detail: 'Unexpected response from malware scanner.',
          quarantine: false,
        });
      }
    });

    socket.on('connect', () => {
      try {
        socket.write('zINSTREAM\0');
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const slice = buffer.subarray(offset, Math.min(buffer.length, offset + chunkSize));
          const lenHeader = Buffer.alloc(4);
          lenHeader.writeUInt32BE(slice.length, 0);
          socket.write(lenHeader);
          socket.write(slice);
        }
        socket.write(Buffer.alloc(4));
      } catch {
        finish({
          status: 'error',
          engine: 'clamav',
          detail: 'Failed to stream file to malware scanner.',
          quarantine: false,
        });
      }
    });
  });
}

export async function scanUploadedDeliveryBuffer(buffer: Buffer): Promise<MalwareScanResult> {
  if (!isClamAvConfigured()) {
    return {
      status: 'scan_unavailable',
      engine: 'none',
      detail: 'SCAN UNAVAILABLE — no malware-scanning service is configured. Extension and signature checks completed.',
      quarantine: false,
    };
  }
  return scanBufferWithClamAv(buffer);
}

export function writeFileSafelyToStore(params: {
  extension: string;
  buffer: Buffer;
  quarantined: boolean;
}): { storedName: string; sha256: string } | null {
  const safeExt = /^[.][a-z0-9]{1,8}$/i.test(params.extension) ? params.extension.toLowerCase() : '.bin';
  const storedName = `dlv_${crypto.randomBytes(10).toString('hex')}${safeExt}`;
  const dest = resolveSafeDeliveryFilePath(storedName, params.quarantined);
  if (!dest) return null;
  fs.writeFileSync(dest, params.buffer, { mode: 0o600 });
  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  return { storedName, sha256 };
}

export function moveStoredFileBetweenQuarantine(params: {
  storedName: string;
  fromQuarantined: boolean;
  toQuarantined: boolean;
}): boolean {
  if (params.fromQuarantined === params.toQuarantined) return true;
  const src = resolveSafeDeliveryFilePath(params.storedName, params.fromQuarantined);
  const dst = resolveSafeDeliveryFilePath(params.storedName, params.toQuarantined);
  if (!src || !dst || !fs.existsSync(src)) return false;
  fs.renameSync(src, dst);
  return true;
}
