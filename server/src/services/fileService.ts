import { getSupabaseAdmin } from '../config/supabase.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { buildStorageKey, sanitizeFilename } from '../utils/crypto.js';
import { validateFileSize, validateFileType } from '../utils/fileValidation.js';
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteS3Object,
  verifyUploadedObject,
} from './s3Service.js';
import type { FileRecord, PublicFileDTO } from '../types/index.js';

export function toPublicFileDTO(file: FileRecord): PublicFileDTO {
  return {
    id: file.id,
    original_name: file.original_name,
    mime_type: file.mime_type,
    file_size: Number(file.file_size),
    created_at: file.created_at,
  };
}

export async function getOrEnsureProfile(userId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url, storage_used, storage_limit, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'Failed to fetch user profile.', 'PROFILE_FETCH_FAILED');
  }

  if (data) {
    return {
      ...data,
      storage_used: Number(data.storage_used),
      storage_limit: Number(data.storage_limit),
    };
  }

  // Fallback creation if auth trigger was delayed
  const { data: created, error: createError } = await supabase
    .from('profiles')
    .insert({
      id: userId,
      storage_used: 0,
      storage_limit: env.defaultStorageLimitBytes,
    })
    .select('id, full_name, avatar_url, storage_used, storage_limit, created_at, updated_at')
    .single();

  if (createError || !created) {
    throw new AppError(500, 'Failed to initialize user profile.', 'PROFILE_INIT_FAILED');
  }

  return {
    ...created,
    storage_used: Number(created.storage_used),
    storage_limit: Number(created.storage_limit),
  };
}

export async function requestUploadUrl(params: {
  userId: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}) {
  const sanitized = sanitizeFilename(params.fileName);
  const typeCheck = validateFileType(sanitized, params.mimeType);
  if (!typeCheck.valid) {
    throw new AppError(400, typeCheck.reason || 'Invalid file type.', 'INVALID_FILE_TYPE');
  }

  const profile = await getOrEnsureProfile(params.userId);
  const sizeCheck = validateFileSize(
    params.fileSize,
    env.maxFileSizeBytes,
    profile.storage_used,
    profile.storage_limit
  );
  if (!sizeCheck.valid) {
    throw new AppError(400, sizeCheck.reason || 'File size rejected.', 'FILE_SIZE_LIMIT');
  }

  const storageKey = buildStorageKey(params.userId, sanitized);
  const { uploadUrl, expiresIn } = await createPresignedUploadUrl({
    storageKey,
    mimeType: params.mimeType,
    contentLength: params.fileSize,
  });

  return {
    uploadUrl,
    storageKey,
    sanitizedName: sanitized,
    expiresIn,
  };
}

export async function confirmFileUpload(params: {
  userId: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
}): Promise<PublicFileDTO> {
  // Ownership check: storageKey MUST be scoped under the authenticated user's prefix
  const expectedPrefix = `users/${params.userId}/`;
  if (!params.storageKey.startsWith(expectedPrefix) || params.storageKey.includes('..')) {
    throw new AppError(403, 'Invalid storage key ownership.', 'FORBIDDEN');
  }

  const sanitized = sanitizeFilename(params.originalName);
  const typeCheck = validateFileType(sanitized, params.mimeType);
  if (!typeCheck.valid) {
    throw new AppError(400, typeCheck.reason || 'Invalid file type.', 'INVALID_FILE_TYPE');
  }

  // Verify the object really exists in S3 and check its real byte size
  const head = await verifyUploadedObject(params.storageKey);
  const actualSize = head.contentLength > 0 ? head.contentLength : params.fileSize;

  const profile = await getOrEnsureProfile(params.userId);
  const sizeCheck = validateFileSize(
    actualSize,
    env.maxFileSizeBytes,
    profile.storage_used,
    profile.storage_limit
  );
  if (!sizeCheck.valid) {
    // Clean up oversized S3 object immediately
    await deleteS3Object(params.storageKey).catch(() => {});
    throw new AppError(400, sizeCheck.reason || 'Uploaded file exceeds allowed limits.', 'FILE_SIZE_LIMIT');
  }

  const supabase = getSupabaseAdmin();
  const { data: inserted, error: insertError } = await supabase
    .from('files')
    .insert({
      user_id: params.userId,
      original_name: sanitized,
      storage_key: params.storageKey,
      mime_type: head.contentType || params.mimeType,
      file_size: actualSize,
    })
    .select('id, user_id, original_name, storage_key, mime_type, file_size, created_at')
    .single();

  if (insertError || !inserted) {
    throw new AppError(500, 'Failed to save file metadata.', 'FILE_SAVE_FAILED');
  }

  // Atomically increment storage_used
  const { error: rpcError } = await supabase.rpc('adjust_user_storage', {
    p_user_id: params.userId,
    p_delta: actualSize,
  });
  if (rpcError) {
    // Fallback direct update if RPC isn't available yet
    await supabase
      .from('profiles')
      .update({ storage_used: profile.storage_used + actualSize })
      .eq('id', params.userId);
  }

  return toPublicFileDTO(inserted as FileRecord);
}

export async function listUserFiles(userId: string): Promise<PublicFileDTO[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('files')
    .select('id, user_id, original_name, storage_key, mime_type, file_size, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new AppError(500, 'Failed to fetch files.', 'FILES_FETCH_FAILED');
  }

  return ((data || []) as FileRecord[]).map(toPublicFileDTO);
}

export async function getUserFileById(userId: string, fileId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('files')
    .select('id, user_id, original_name, storage_key, mime_type, file_size, created_at')
    .eq('id', fileId)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'Failed to fetch file details.', 'FILE_FETCH_FAILED');
  }
  if (!data) {
    throw new AppError(404, 'File not found.', 'FILE_NOT_FOUND');
  }
  if (data.user_id !== userId) {
    throw new AppError(403, 'You do not have permission to access this file.', 'FORBIDDEN');
  }

  const file = data as FileRecord;
  let previewUrl: string | null = null;
  if (env.awsS3Bucket) {
    const signed = await createPresignedDownloadUrl({
      storageKey: file.storage_key,
      originalName: file.original_name,
      mimeType: file.mime_type,
      inline: true,
    });
    previewUrl = signed.downloadUrl;
  }

  return {
    ...toPublicFileDTO(file),
    previewUrl,
  };
}

export async function deleteUserFile(userId: string, fileId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('files')
    .select('id, user_id, storage_key, file_size')
    .eq('id', fileId)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'Failed to locate file for deletion.', 'FILE_DELETE_FAILED');
  }
  if (!data) {
    throw new AppError(404, 'File not found.', 'FILE_NOT_FOUND');
  }
  if (data.user_id !== userId) {
    throw new AppError(403, 'You do not have permission to delete this file.', 'FORBIDDEN');
  }

  // Delete from S3 first to avoid orphaned cloud objects
  await deleteS3Object(data.storage_key);

  const { error: deleteError } = await supabase
    .from('files')
    .delete()
    .eq('id', fileId)
    .eq('user_id', userId);

  if (deleteError) {
    throw new AppError(500, 'Failed to remove file record from database.', 'FILE_DELETE_FAILED');
  }

  const { error: rpcError } = await supabase.rpc('adjust_user_storage', {
    p_user_id: userId,
    p_delta: -Number(data.file_size),
  });
  if (rpcError) {
    const profile = await getOrEnsureProfile(userId);
    await supabase
      .from('profiles')
      .update({ storage_used: Math.max(0, profile.storage_used - Number(data.file_size)) })
      .eq('id', userId);
  }
}
