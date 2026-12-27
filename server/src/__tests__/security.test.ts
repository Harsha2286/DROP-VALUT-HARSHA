import { describe, expect, it } from 'vitest';
import {
  buildStorageKey,
  generateShareToken,
  hashPassword,
  hashShareToken,
  sanitizeFilename,
  verifyPassword,
} from '../utils/crypto.js';
import {
  deriveShareStatus,
  validateFileSize,
  validateFileType,
} from '../utils/fileValidation.js';

describe('crypto utilities', () => {
  it('generates high-entropy URL-safe unique share tokens', () => {
    const t1 = generateShareToken();
    const t2 = generateShareToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('hashes share tokens deterministically with SHA-256 without storing raw token', () => {
    const token = generateShareToken();
    const h1 = hashShareToken(token);
    const h2 = hashShareToken(token);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(token);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
  });

  it('hashes and verifies share link passwords using bcrypt', async () => {
    const hash = await hashPassword('s3cr3t-vault-pass');
    expect(hash).not.toContain('s3cr3t-vault-pass');
    expect(await verifyPassword('s3cr3t-vault-pass', hash)).toBe(true);
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('sanitizes filenames against path traversal and header injection', () => {
    expect(sanitizeFilename('../../etc/passwd')).not.toContain('/');
    expect(sanitizeFilename('report\r\nSet-Cookie: evil=1.pdf')).not.toMatch(/[\r\n]/);
    expect(sanitizeFilename('')).toBe('file');
  });

  it('scopes S3 storage keys strictly under user prefix', () => {
    const key = buildStorageKey('user-123', 'report.pdf');
    expect(key.startsWith('users/user-123/')).toBe(true);
    expect(key.endsWith('.pdf')).toBe(true);
  });
});

describe('file validation & share status logic', () => {
  it('blocks executable extensions even with benign MIME type', () => {
    expect(validateFileType('installer.exe', 'application/octet-stream').valid).toBe(false);
    expect(validateFileType('payload.ps1', 'text/plain').valid).toBe(false);
    expect(validateFileType('script.bat', 'text/plain').valid).toBe(false);
  });

  it('allows legitimate documents, images, videos, and archives', () => {
    expect(validateFileType('architecture.pdf', 'application/pdf').valid).toBe(true);
    expect(validateFileType('banner.png', 'image/png').valid).toBe(true);
    expect(validateFileType('backup.zip', 'application/zip').valid).toBe(true);
  });

  it('enforces max file size and account storage quota', () => {
    const max50MB = 50 * 1024 * 1024;
    const quota1GB = 1024 * 1024 * 1024;

    expect(validateFileSize(1024, max50MB, 0, quota1GB).valid).toBe(true);
    expect(validateFileSize(0, max50MB, 0, quota1GB).valid).toBe(false);
    expect(validateFileSize(max50MB + 1, max50MB, 0, quota1GB).valid).toBe(false);
    expect(validateFileSize(20 * 1024 * 1024, max50MB, quota1GB - 5 * 1024 * 1024, quota1GB).valid).toBe(false);
  });

  it('derives share link status accurately (active, revoked, expired, limit_reached)', () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    const past = new Date(Date.now() - 60_000).toISOString();

    expect(deriveShareStatus({ is_active: true, expires_at: future, max_downloads: 5, download_count: 1 })).toBe('active');
    expect(deriveShareStatus({ is_active: false, expires_at: future, max_downloads: 5, download_count: 1 })).toBe('revoked');
    expect(deriveShareStatus({ is_active: true, expires_at: past, max_downloads: 5, download_count: 1 })).toBe('expired');
    expect(deriveShareStatus({ is_active: true, expires_at: future, max_downloads: 3, download_count: 3 })).toBe('limit_reached');
  });
});
