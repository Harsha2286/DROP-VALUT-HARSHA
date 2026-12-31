import { getSupabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import {
  generateShareToken,
  hashPassword,
  hashShareToken,
  verifyPassword,
} from '../utils/crypto.js';
import { deriveShareStatus } from '../utils/fileValidation.js';
import { createPresignedDownloadUrl } from './s3Service.js';
import type { ShareLinkDTO } from '../types/index.js';

function resolveExpiration(expiresIn?: string, customExpiresAt?: string | null): string | null {
  if (!expiresIn || expiresIn === 'never') return null;
  if (expiresIn === 'custom') {
    if (!customExpiresAt) {
      throw new AppError(400, 'Custom expiration timestamp is required.', 'INVALID_EXPIRATION');
    }
    const ts = new Date(customExpiresAt).getTime();
    if (Number.isNaN(ts) || ts <= Date.now()) {
      throw new AppError(400, 'Expiration date must be in the future.', 'INVALID_EXPIRATION');
    }
    return new Date(ts).toISOString();
  }

  const durations: Record<string, number> = {
    '1h': 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000,
  };
  const delta = durations[expiresIn];
  if (!delta) {
    throw new AppError(400, 'Invalid expiration option.', 'INVALID_EXPIRATION');
  }
  return new Date(Date.now() + delta).toISOString();
}

function toShareLinkDTO(row: Record<string, unknown>): ShareLinkDTO {
  const file = row.files as { original_name?: string; file_size?: number; mime_type?: string } | null | undefined;
  const link = {
    id: String(row.id),
    file_id: String(row.file_id),
    file_name: file?.original_name,
    file_size: file?.file_size !== undefined ? Number(file.file_size) : undefined,
    mime_type: file?.mime_type,
    has_password: Boolean(row.password_hash),
    expires_at: (row.expires_at as string | null) ?? null,
    max_downloads: row.max_downloads !== null && row.max_downloads !== undefined ? Number(row.max_downloads) : null,
    download_count: Number(row.download_count ?? 0),
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at),
  };
  return {
    ...link,
    status: deriveShareStatus(link),
  };
}

export async function createShareLink(params: {
  userId: string;
  fileId: string;
  expiresIn?: string;
  customExpiresAt?: string | null;
  password?: string | null;
  maxDownloads?: number | null;
  baseUrlOverride?: string;
}): Promise<{ share: ShareLinkDTO; shareUrl: string; token: string }> {
  const supabase = getSupabaseAdmin();

  // Ownership check on file
  const { data: file, error: fileError } = await supabase
    .from('files')
    .select('id, user_id, original_name, file_size, mime_type')
    .eq('id', params.fileId)
    .maybeSingle();

  if (fileError) {
    throw new AppError(500, 'Failed to verify file ownership.', 'FILE_FETCH_FAILED');
  }
  if (!file) {
    throw new AppError(404, 'File not found.', 'FILE_NOT_FOUND');
  }
  if (file.user_id !== params.userId) {
    throw new AppError(403, 'You can only share files you own.', 'FORBIDDEN');
  }

  const rawToken = generateShareToken();
  const tokenHash = hashShareToken(rawToken);
  const passwordHash = params.password ? await hashPassword(params.password) : null;
  const expiresAt = resolveExpiration(params.expiresIn, params.customExpiresAt);

  const { data: inserted, error: insertError } = await supabase
    .from('share_links')
    .insert({
      file_id: params.fileId,
      user_id: params.userId,
      token_hash: tokenHash,
      password_hash: passwordHash,
      expires_at: expiresAt,
      max_downloads: params.maxDownloads ?? null,
      download_count: 0,
      is_active: true,
    })
    .select('id, file_id, password_hash, expires_at, max_downloads, download_count, is_active, created_at')
    .single();

  if (insertError || !inserted) {
    throw new AppError(500, 'Failed to create share link.', 'SHARE_CREATE_FAILED');
  }

  const baseUrl = (params.baseUrlOverride || env.publicShareBaseUrl).replace(/\/+$/, '');
  const shareUrl = `${baseUrl}/s/${rawToken}`;
  const share = toShareLinkDTO({ ...inserted, files: file });

  return { share, shareUrl, token: rawToken };
}

export async function listUserShares(userId: string): Promise<ShareLinkDTO[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('share_links')
    .select('id, file_id, password_hash, expires_at, max_downloads, download_count, is_active, created_at, files(original_name, file_size, mime_type)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new AppError(500, 'Failed to fetch share links.', 'SHARES_FETCH_FAILED');
  }

  return (data || []).map((row) => toShareLinkDTO(row as Record<string, unknown>));
}

export async function getUserShareById(userId: string, shareId: string): Promise<ShareLinkDTO> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('share_links')
    .select('id, user_id, file_id, password_hash, expires_at, max_downloads, download_count, is_active, created_at, files(original_name, file_size, mime_type)')
    .eq('id', shareId)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'Failed to fetch share link.', 'SHARE_FETCH_FAILED');
  }
  if (!data) {
    throw new AppError(404, 'Share link not found.', 'SHARE_NOT_FOUND');
  }
  if (data.user_id !== userId) {
    throw new AppError(403, 'You do not have permission to view this share link.', 'FORBIDDEN');
  }

  return toShareLinkDTO(data as Record<string, unknown>);
}

export async function updateUserShare(
  userId: string,
  shareId: string,
  updates: {
    isActive?: boolean;
    expiresAt?: string | null;
    maxDownloads?: number | null;
    password?: string | null;
    removePassword?: boolean;
  }
): Promise<ShareLinkDTO> {
  const supabase = getSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabase
    .from('share_links')
    .select('id, user_id')
    .eq('id', shareId)
    .maybeSingle();

  if (fetchError) {
    throw new AppError(500, 'Failed to locate share link.', 'SHARE_UPDATE_FAILED');
  }
  if (!existing) {
    throw new AppError(404, 'Share link not found.', 'SHARE_NOT_FOUND');
  }
  if (existing.user_id !== userId) {
    throw new AppError(403, 'You do not have permission to modify this share link.', 'FORBIDDEN');
  }

  const patch: Record<string, unknown> = {};
  if (updates.isActive !== undefined) patch.is_active = updates.isActive;
  if (updates.expiresAt !== undefined) patch.expires_at = updates.expiresAt;
  if (updates.maxDownloads !== undefined) patch.max_downloads = updates.maxDownloads;
  if (updates.removePassword) {
    patch.password_hash = null;
  } else if (updates.password) {
    patch.password_hash = await hashPassword(updates.password);
  }

  const { data: updated, error: updateError } = await supabase
    .from('share_links')
    .update(patch)
    .eq('id', shareId)
    .eq('user_id', userId)
    .select('id, file_id, password_hash, expires_at, max_downloads, download_count, is_active, created_at, files(original_name, file_size, mime_type)')
    .single();

  if (updateError || !updated) {
    throw new AppError(500, 'Failed to update share link.', 'SHARE_UPDATE_FAILED');
  }

  return toShareLinkDTO(updated as Record<string, unknown>);
}

export async function deleteUserShare(userId: string, shareId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchError } = await supabase
    .from('share_links')
    .select('id, user_id')
    .eq('id', shareId)
    .maybeSingle();

  if (fetchError) {
    throw new AppError(500, 'Failed to locate share link.', 'SHARE_DELETE_FAILED');
  }
  if (!existing) {
    throw new AppError(404, 'Share link not found.', 'SHARE_NOT_FOUND');
  }
  if (existing.user_id !== userId) {
    throw new AppError(403, 'You do not have permission to delete this share link.', 'FORBIDDEN');
  }

  const { error: deleteError } = await supabase
    .from('share_links')
    .delete()
    .eq('id', shareId)
    .eq('user_id', userId);

  if (deleteError) {
    throw new AppError(500, 'Failed to delete share link.', 'SHARE_DELETE_FAILED');
  }
}

export async function getPublicShareMetadata(rawToken: string) {
  const supabase = getSupabaseAdmin();
  const tokenHash = hashShareToken(rawToken);

  const { data, error } = await supabase
    .from('share_links')
    .select('id, password_hash, expires_at, max_downloads, download_count, is_active, files(original_name, mime_type, file_size)')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'Failed to load share link.', 'SHARE_FETCH_FAILED');
  }
  if (!data) {
    throw new AppError(404, 'This share link does not exist or has been removed.', 'LINK_NOT_FOUND');
  }

  const status = deriveShareStatus({
    is_active: Boolean(data.is_active),
    expires_at: data.expires_at as string | null,
    max_downloads: data.max_downloads as number | null,
    download_count: Number(data.download_count ?? 0),
  });

  const file = data.files as unknown as { original_name: string; mime_type: string; file_size: number } | null;
  if (!file) {
    throw new AppError(404, 'The shared file is no longer available.', 'FILE_NOT_FOUND');
  }

  return {
    status,
    requiresPassword: Boolean(data.password_hash),
    fileName: file.original_name,
    mimeType: file.mime_type,
    fileSize: Number(file.file_size),
    expiresAt: data.expires_at,
    maxDownloads: data.max_downloads,
    remainingDownloads:
      data.max_downloads !== null
        ? Math.max(0, Number(data.max_downloads) - Number(data.download_count ?? 0))
        : null,
  };
}

export async function verifyPublicSharePassword(rawToken: string, password: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const tokenHash = hashShareToken(rawToken);

  const { data, error } = await supabase
    .from('share_links')
    .select('id, password_hash, expires_at, max_downloads, download_count, is_active')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (error || !data) {
    throw new AppError(404, 'Share link not found.', 'LINK_NOT_FOUND');
  }

  const status = deriveShareStatus({
    is_active: Boolean(data.is_active),
    expires_at: data.expires_at as string | null,
    max_downloads: data.max_downloads as number | null,
    download_count: Number(data.download_count ?? 0),
  });
  if (status !== 'active') {
    throw new AppError(410, `This share link is ${status.replace('_', ' ')}.`, `LINK_${status.toUpperCase()}`);
  }

  if (!data.password_hash) return true;
  return verifyPassword(password, String(data.password_hash));
}

export async function executePublicShareDownload(rawToken: string, password?: string) {
  const supabase = getSupabaseAdmin();
  const tokenHash = hashShareToken(rawToken);

  // First check password protection before consuming download count
  const { data: linkMeta, error: metaError } = await supabase
    .from('share_links')
    .select('id, password_hash, expires_at, max_downloads, download_count, is_active')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (metaError) {
    throw new AppError(500, 'Failed to verify share link.', 'SHARE_VERIFY_FAILED');
  }
  if (!linkMeta) {
    throw new AppError(404, 'Share link not found.', 'LINK_NOT_FOUND');
  }

  if (linkMeta.password_hash) {
    if (!password) {
      throw new AppError(401, 'A password is required to download this file.', 'PASSWORD_REQUIRED');
    }
    const ok = await verifyPassword(password, String(linkMeta.password_hash));
    if (!ok) {
      throw new AppError(403, 'Incorrect password for this share link.', 'INVALID_PASSWORD');
    }
  }

  // Atomically check limits, increment download_count, and log download
  const { data: rpcRows, error: rpcError } = await supabase.rpc('consume_share_link_download', {
    p_token_hash: tokenHash,
  });

  let row: {
    share_link_id: string;
    original_name: string | null;
    storage_key: string | null;
    mime_type: string | null;
    file_size: number | null;
    download_count: number | null;
    max_downloads: number | null;
    outcome: string;
  };

  if (!rpcError && rpcRows && rpcRows.length > 0) {
    row = rpcRows[0];
  } else {
    // Fallback path (e.g., if legacy RPC triggers PL/pgSQL 42702 ambiguous column on download_count)
    const { data: fullLink, error: fullErr } = await supabase
      .from('share_links')
      .select('id, file_id, expires_at, max_downloads, download_count, is_active, files(original_name, storage_key, mime_type, file_size)')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (fullErr || !fullLink) {
      throw new AppError(500, 'Failed to process download authorization.', 'DOWNLOAD_AUTH_FAILED');
    }

    const status = deriveShareStatus({
      is_active: Boolean(fullLink.is_active),
      expires_at: fullLink.expires_at as string | null,
      max_downloads: fullLink.max_downloads as number | null,
      download_count: Number(fullLink.download_count ?? 0),
    });

    if (status !== 'active') {
      await supabase.from('downloads').insert({ share_link_id: fullLink.id, status: 'blocked' });
      row = {
        share_link_id: fullLink.id,
        original_name: null,
        storage_key: null,
        mime_type: null,
        file_size: null,
        download_count: Number(fullLink.download_count ?? 0),
        max_downloads: fullLink.max_downloads as number | null,
        outcome: status,
      };
    } else {
      const file = fullLink.files as unknown as {
        original_name: string;
        storage_key: string;
        mime_type: string;
        file_size: number;
      } | null;

      if (!file) {
        await supabase.from('downloads').insert({ share_link_id: fullLink.id, status: 'failed' });
        throw new AppError(404, 'The underlying file is no longer available.', 'LINK_FILE_MISSING');
      }

      const nextCount = Number(fullLink.download_count ?? 0) + 1;
      await supabase
        .from('share_links')
        .update({ download_count: nextCount })
        .eq('id', fullLink.id);
      await supabase.from('downloads').insert({ share_link_id: fullLink.id, status: 'completed' });

      row = {
        share_link_id: fullLink.id,
        original_name: file.original_name,
        storage_key: file.storage_key,
        mime_type: file.mime_type,
        file_size: Number(file.file_size),
        download_count: nextCount,
        max_downloads: fullLink.max_downloads as number | null,
        outcome: 'ok',
      };
    }
  }

  if (row.outcome !== 'ok') {
    const map: Record<string, [number, string]> = {
      not_found: [404, 'Share link not found.'],
      revoked: [410, 'This share link has been revoked by the owner.'],
      expired: [410, 'This share link has expired.'],
      limit_reached: [410, 'This share link has reached its maximum download limit.'],
      file_missing: [404, 'The underlying file is no longer available.'],
    };
    const [statusCode, msg] = map[row.outcome] ?? [403, 'Download is not permitted.'];
    throw new AppError(statusCode, msg, `LINK_${row.outcome.toUpperCase()}`);
  }

  const signed = await createPresignedDownloadUrl({
    storageKey: row.storage_key!,
    originalName: row.original_name!,
    mimeType: row.mime_type!,
    inline: false,
  });

  return {
    downloadUrl: signed.downloadUrl,
    expiresIn: signed.expiresIn,
    fileName: row.original_name!,
    fileSize: Number(row.file_size ?? 0),
    downloadCount: Number(row.download_count ?? 0),
    maxDownloads: row.max_downloads,
  };
}
