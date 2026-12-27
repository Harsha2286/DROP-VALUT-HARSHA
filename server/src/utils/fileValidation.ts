import path from 'path';

const ALLOWED_MIME_PREFIXES = [
  'image/',
  'video/',
  'audio/',
  'text/',
];

const ALLOWED_EXACT_MIMES = new Set([
  'application/pdf',
  'application/json',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-tar',
  'application/gzip',
  'application/x-7z-compressed',
  'application/vnd.rar',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/rtf',
  'application/xml',
  'application/octet-stream',
]);

const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.com', '.msi', '.msp', '.scr',
  '.ps1', '.vbs', '.vbe', '.wsf', '.wsh', '.hta',
  '.sh', '.bash', '.dll', '.sys', '.drv', '.pif',
]);

export function validateFileType(filename: string, mimeType: string): { valid: boolean; reason?: string } {
  const ext = path.extname(filename).toLowerCase();
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, reason: `File extension "${ext}" is blocked for security reasons.` };
  }

  const normalizedMime = mimeType.toLowerCase().trim();
  const isAllowed =
    ALLOWED_EXACT_MIMES.has(normalizedMime) ||
    ALLOWED_MIME_PREFIXES.some((prefix) => normalizedMime.startsWith(prefix));

  if (!isAllowed) {
    return { valid: false, reason: `MIME type "${mimeType}" is not permitted.` };
  }

  return { valid: true };
}

export function validateFileSize(
  sizeBytes: number,
  maxFileSizeBytes: number,
  storageUsed: number,
  storageLimit: number
): { valid: boolean; reason?: string } {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, reason: 'File size must be a positive number.' };
  }
  if (sizeBytes > maxFileSizeBytes) {
    const maxMb = Math.round(maxFileSizeBytes / (1024 * 1024));
    return { valid: false, reason: `File exceeds maximum allowed size of ${maxMb} MB.` };
  }
  if (storageUsed + sizeBytes > storageLimit) {
    return { valid: false, reason: 'Insufficient storage quota remaining in your account.' };
  }
  return { valid: true };
}

export function deriveShareStatus(link: {
  is_active: boolean;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
}): 'active' | 'expired' | 'revoked' | 'limit_reached' {
  if (!link.is_active) return 'revoked';
  if (link.expires_at && new Date(link.expires_at).getTime() <= Date.now()) return 'expired';
  if (link.max_downloads !== null && link.download_count >= link.max_downloads) return 'limit_reached';
  return 'active';
}
