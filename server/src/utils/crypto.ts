import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

const BCRYPT_ROUNDS = 10;

/**
 * Generates a cryptographically secure URL-safe random share token.
 * 32 random bytes = 256 bits of entropy.
 */
export function generateShareToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Computes a deterministic SHA-256 hash of a share token (with optional server pepper).
 * Only this hash is stored in PostgreSQL; the raw token is returned once on creation.
 */
export function hashShareToken(token: string): string {
  return crypto
    .createHash('sha256')
    .update(`${env.shareTokenPepper}:${token}`)
    .digest('hex');
}

/**
 * Hashes an optional share link password using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verifies a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generates a randomized, path-traversal-proof S3 object key scoped to the user.
 */
export function buildStorageKey(userId: string, sanitizedFilename: string): string {
  const uniqueId = crypto.randomUUID();
  const safeExt = sanitizedFilename.includes('.')
    ? sanitizedFilename.slice(sanitizedFilename.lastIndexOf('.')).toLowerCase().replace(/[^a-z0-9.]/g, '')
    : '';
  return `users/${userId}/${uniqueId}${safeExt}`;
}

/**
 * Sanitizes a user-supplied filename for safe storage and Content-Disposition headers.
 */
export function sanitizeFilename(name: string): string {
  const base = name.replace(/[/\\]/g, '').replace(/[\r\n\0]/g, '').trim();
  const cleaned = base.replace(/[^\w.\- ()[\]]+/g, '_').slice(0, 200);
  return cleaned.length > 0 ? cleaned : 'file';
}
